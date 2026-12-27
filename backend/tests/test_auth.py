from datetime import datetime, timedelta, timezone
import json
from types import SimpleNamespace

from fastapi.testclient import TestClient
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.security import auth_rate_limiter, create_access_token, hash_reset_token
from app.db.database import Base, get_db
from app.db.models import PasswordResetToken, User
from app.main import app
from app.services import gemini_service


@pytest.fixture()
def auth_test_db(tmp_path):
    db_file = tmp_path / "test_auth.db"
    engine = create_engine(
        f"sqlite:///{db_file.as_posix()}",
        connect_args={"check_same_thread": False},
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    auth_rate_limiter.enabled = False

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    try:
        yield TestingSessionLocal
    finally:
        app.dependency_overrides.clear()
        auth_rate_limiter.enabled = True
        engine.dispose()


def test_register_success_duplicate_invalid_email_and_weak_password(auth_test_db):
    with TestClient(app) as client:
        # Successful registration
        res = client.post(
            "/api/auth/register",
            json={
                "full_name": "Priya Sharma",
                "email": "Priya@Example.com",
                "password": "StrongPass1!",
                "confirm_password": "StrongPass1!",
            },
        )
        assert res.status_code == 201
        body = res.json()
        assert body["success"] is True
        assert body["access_token"]
        assert body["user"]["email"] == "priya@example.com"
        assert "hashed_password" not in body["user"]

        # Duplicate email -> 409
        dup = client.post(
            "/api/auth/register",
            json={
                "full_name": "Priya Two",
                "email": "priya@example.com",
                "password": "StrongPass1!",
                "confirm_password": "StrongPass1!",
            },
        )
        assert dup.status_code == 409

        # Invalid email -> 422
        bad_email = client.post(
            "/api/auth/register",
            json={
                "full_name": "Invalid Email",
                "email": "not-an-email",
                "password": "StrongPass1!",
                "confirm_password": "StrongPass1!",
            },
        )
        assert bad_email.status_code == 422

        # Weak password -> 422
        weak_pw = client.post(
            "/api/auth/register",
            json={
                "full_name": "Weak Pass",
                "email": "weak@example.com",
                "password": "weak",
                "confirm_password": "weak",
            },
        )
        assert weak_pw.status_code == 422


def test_login_remember_me_wrong_password_unknown_email_and_logout(auth_test_db):
    with TestClient(app) as client:
        client.post(
            "/api/auth/register",
            json={
                "full_name": "Aarav Mehta",
                "email": "aarav@example.com",
                "password": "ValidPass123!",
                "confirm_password": "ValidPass123!",
            },
        )

        # Unknown email -> 401
        unknown = client.post(
            "/api/auth/login",
            json={"email": "nobody@example.com", "password": "ValidPass123!"},
        )
        assert unknown.status_code == 401

        # Incorrect password -> 401
        wrong_pw = client.post(
            "/api/auth/login",
            json={"email": "aarav@example.com", "password": "WrongPassword1!"},
        )
        assert wrong_pw.status_code == 401

        # Successful login with remember_me=True
        login_res = client.post(
            "/api/auth/login",
            json={"email": "aarav@example.com", "password": "ValidPass123!", "remember_me": True},
        )
        assert login_res.status_code == 200
        login_body = login_res.json()
        assert login_body["remember_me"] is True
        assert login_body["expires_in"] > 86400
        token = login_body["access_token"]

        # Protected endpoint succeeds with token
        me_res = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
        assert me_res.status_code == 200
        assert me_res.json()["email"] == "aarav@example.com"

        # Unauthenticated protected endpoint -> 401
        assert client.get("/api/auth/me").status_code == 401

        # Logout invalidates token
        logout_res = client.post("/api/auth/logout", headers={"Authorization": f"Bearer {token}"})
        assert logout_res.status_code == 200
        assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"}).status_code == 401


def test_expired_or_invalid_jwt_rejected(auth_test_db):
    SessionLocal = auth_test_db
    with TestClient(app) as client:
        reg = client.post(
            "/api/auth/register",
            json={
                "full_name": "Token Tester",
                "email": "tokentest@example.com",
                "password": "TokenPass123!",
                "confirm_password": "TokenPass123!",
            },
        )
        user_id = reg.json()["user"]["id"]

        expired_token, _ = create_access_token(
            user_id=user_id,
            token_version=1,
            expires_delta=timedelta(seconds=-10),
        )
        assert (
            client.get("/api/auth/me", headers={"Authorization": f"Bearer {expired_token}"}).status_code
            == 401
        )
        assert (
            client.get("/api/auth/me", headers={"Authorization": "Bearer invalid.jwt.token"}).status_code
            == 401
        )


def test_account_update_and_password_change(auth_test_db):
    with TestClient(app) as client:
        reg = client.post(
            "/api/auth/register",
            json={
                "full_name": "Neha Kapoor",
                "email": "neha@example.com",
                "password": "InitialPass1!",
                "confirm_password": "InitialPass1!",
            },
        )
        token = reg.json()["access_token"]

        patch_res = client.patch(
            "/api/auth/me",
            headers={"Authorization": f"Bearer {token}"},
            json={"full_name": "Neha K. Sharma", "headline": "ML Engineer", "target_role": "AI Engineer"},
        )
        assert patch_res.status_code == 200
        assert patch_res.json()["full_name"] == "Neha K. Sharma"
        assert patch_res.json()["headline"] == "ML Engineer"

        change_res = client.post(
            "/api/auth/change-password",
            headers={"Authorization": f"Bearer {token}"},
            json={
                "current_password": "InitialPass1!",
                "new_password": "UpdatedPass2@",
                "confirm_password": "UpdatedPass2@",
            },
        )
        assert change_res.status_code == 200
        new_token = change_res.json()["access_token"]

        # Old token invalidated, new token works
        assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"}).status_code == 401
        assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {new_token}"}).status_code == 200


def test_password_reset_workflow_and_token_reuse_prevention(auth_test_db):
    SessionLocal = auth_test_db
    with TestClient(app) as client:
        reg = client.post(
            "/api/auth/register",
            json={
                "full_name": "Reset User",
                "email": "reset@example.com",
                "password": "OldPassword1!",
                "confirm_password": "OldPassword1!",
            },
        )
        user_id = reg.json()["user"]["id"]

        # Unknown email returns same 200 message (no enumeration)
        anon_res = client.post("/api/auth/forgot-password", json={"email": "unknown@example.com"})
        assert anon_res.status_code == 200

        known_res = client.post("/api/auth/forgot-password", json={"email": "reset@example.com"})
        assert known_res.status_code == 200
        assert "token" not in known_res.json()["message"].lower()

        # Seed a known raw token hash directly to test validation, expiration, and single-use
        raw_token = "SecureTestResetToken_1234567890"
        db = SessionLocal()
        db.add(
            PasswordResetToken(
                user_id=user_id,
                token_hash=hash_reset_token(raw_token),
                expires_at=datetime.now(timezone.utc) + timedelta(minutes=15),
            )
        )
        db.commit()
        db.close()

        reset_res = client.post(
            "/api/auth/reset-password",
            json={
                "token": raw_token,
                "new_password": "BrandNewPass9#",
                "confirm_password": "BrandNewPass9#",
            },
        )
        assert reset_res.status_code == 200

        # Token cannot be reused
        reuse_res = client.post(
            "/api/auth/reset-password",
            json={
                "token": raw_token,
                "new_password": "AnotherPass9#",
                "confirm_password": "AnotherPass9#",
            },
        )
        assert reuse_res.status_code == 400

        # New password logs in successfully
        login_res = client.post(
            "/api/auth/login",
            json={"email": "reset@example.com", "password": "BrandNewPass9!"},
        )
        assert login_res.status_code == 401
        login_ok = client.post(
            "/api/auth/login",
            json={"email": "reset@example.com", "password": "BrandNewPass9#"},
        )
        assert login_ok.status_code == 200


def test_candidate_data_isolation_across_accounts(monkeypatch, auth_test_db):
    mock_profile = {
        "candidate_name": "Candidate A",
        "headline": "Backend Engineer",
        "experience_level": "Junior",
        "years_of_experience": 1.5,
        "skills": ["Python", "FastAPI"],
        "projects": ["API Service"],
        "education": ["B.S. CS"],
        "suggested_focus_areas": ["FastAPI"],
        "summary": "Backend engineer with Python and FastAPI.",
    }

    class FakeModels:
        def generate_content(self, **_kwargs):
            return SimpleNamespace(text=json.dumps(mock_profile))

    monkeypatch.setattr(
        gemini_service,
        "_get_gemini_client",
        lambda: SimpleNamespace(models=FakeModels()),
    )

    with TestClient(app) as client:
        reg_a = client.post(
            "/api/auth/register",
            json={
                "full_name": "Candidate A",
                "email": "a@example.com",
                "password": "PasswordA1!",
                "confirm_password": "PasswordA1!",
            },
        )
        token_a = reg_a.json()["access_token"]

        reg_b = client.post(
            "/api/auth/register",
            json={
                "full_name": "Candidate B",
                "email": "b@example.com",
                "password": "PasswordB1!",
                "confirm_password": "PasswordB1!",
            },
        )
        token_b = reg_b.json()["access_token"]

        # Candidate A creates a profile
        prof_res = client.post(
            "/api/profiles/extract",
            headers={"Authorization": f"Bearer {token_a}"},
            json={"resume_text": "Candidate A is a Backend Engineer skilled in Python and FastAPI."},
        )
        assert prof_res.status_code == 200
        profile_id = prof_res.json()["profile_id"]

        # Candidate B cannot read or modify Candidate A's profile
        assert (
            client.get(
                f"/api/profiles/{profile_id}",
                headers={"Authorization": f"Bearer {token_b}"},
            ).status_code
            == 403
        )
        assert (
            client.patch(
                f"/api/profiles/{profile_id}",
                headers={"Authorization": f"Bearer {token_b}"},
                json={"headline": "Hijacked"},
            ).status_code
            == 403
        )
        # Unauthenticated user also cannot access owned profile
        assert client.get(f"/api/profiles/{profile_id}").status_code == 403
