import json
from types import SimpleNamespace

import pytest
from google.genai import errors as genai_errors
from pydantic import BaseModel

from app.services import gemini_service


class _DemoSchema(BaseModel):
    message: str


def _make_api_error(code: int, message: str):
    return genai_errors.APIError(code, {"error": {"code": code, "message": message}})


def test_retries_transient_503_then_succeeds(monkeypatch):
    sleeps = []
    monkeypatch.setattr(gemini_service.time, "sleep", lambda s: sleeps.append(s))

    attempts = {"count": 0}

    class FakeModels:
        def generate_content(self, **_kwargs):
            attempts["count"] += 1
            if attempts["count"] == 1:
                raise _make_api_error(503, "Service Unavailable")
            return SimpleNamespace(text=json.dumps({"message": "ok"}))

    res = gemini_service._call_gemini_json(
        "test",
        _DemoSchema,
        client=SimpleNamespace(models=FakeModels()),
    )
    assert res.message == "ok"
    assert attempts["count"] == 2
    assert sleeps == [gemini_service.RETRY_BASE_DELAY_SECONDS]


def test_retries_429_with_exponential_backoff_and_exhausts(monkeypatch):
    sleeps = []
    monkeypatch.setattr(gemini_service.time, "sleep", lambda s: sleeps.append(s))

    attempts = {"count": 0}

    class FakeModels:
        def generate_content(self, **_kwargs):
            attempts["count"] += 1
            raise _make_api_error(429, "RESOURCE_EXHAUSTED")

    with pytest.raises(gemini_service.GeminiServiceError) as exc_info:
        gemini_service._call_gemini_json(
            "test",
            _DemoSchema,
            client=SimpleNamespace(models=FakeModels()),
        )
    assert exc_info.value.status_code == 429
    assert attempts["count"] == gemini_service.MAX_GEMINI_RETRIES + 1
    assert sleeps == [0.6, 1.2]


def test_does_not_retry_permanent_400_or_403_or_malformed_json(monkeypatch):
    sleeps = []
    monkeypatch.setattr(gemini_service.time, "sleep", lambda s: sleeps.append(s))

    for code, msg in [(400, "INVALID_ARGUMENT"), (403, "PERMISSION_DENIED")]:
        attempts = {"count": 0}

        class FakeModels:
            def generate_content(self, **_kwargs):
                attempts["count"] += 1
                raise _make_api_error(code, msg)

        with pytest.raises(gemini_service.GeminiServiceError):
            gemini_service._call_gemini_json(
                "test",
                _DemoSchema,
                client=SimpleNamespace(models=FakeModels()),
            )
        assert attempts["count"] == 1

    # Malformed JSON must not retry
    bad_attempts = {"count": 0}

    class BadJsonModels:
        def generate_content(self, **_kwargs):
            bad_attempts["count"] += 1
            return SimpleNamespace(text="{not-json")

    with pytest.raises(gemini_service.GeminiServiceError) as exc_info:
        gemini_service._call_gemini_json(
            "test",
            _DemoSchema,
            client=SimpleNamespace(models=BadJsonModels()),
        )
    assert exc_info.value.status_code == 502
    assert bad_attempts["count"] == 1
    assert sleeps == []


def test_retries_timeout_and_returns_504_on_exhaustion(monkeypatch):
    sleeps = []
    monkeypatch.setattr(gemini_service.time, "sleep", lambda s: sleeps.append(s))

    attempts = {"count": 0}

    class TimeoutModels:
        def generate_content(self, **_kwargs):
            attempts["count"] += 1
            raise TimeoutError("request timed out")

    with pytest.raises(gemini_service.GeminiServiceError) as exc_info:
        gemini_service._call_gemini_json(
            "test",
            _DemoSchema,
            client=SimpleNamespace(models=TimeoutModels()),
        )
    assert exc_info.value.status_code == 504
    assert "timed out" in exc_info.value.detail.lower()
    assert attempts["count"] == gemini_service.MAX_GEMINI_RETRIES + 1
    assert sleeps == [0.6, 1.2]
