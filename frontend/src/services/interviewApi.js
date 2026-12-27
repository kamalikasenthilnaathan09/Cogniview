import { getApiBaseUrl } from './resumeApi';
import { getStoredAuthToken } from './authApi';

async function requestInterviewApi(path, options = {}) {
  const baseUrl = getApiBaseUrl().replace(/\/+$/, '');
  const token = getStoredAuthToken();
  let response;

  try {
    response = await fetch(`${baseUrl}${path}`, {
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
      },
      ...options,
    });
  } catch {
    throw new Error(
      `Unable to reach the backend server at ${baseUrl}. Please verify that the FastAPI server is running and try again.`
    );
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    if (payload && typeof payload.detail === 'string' && payload.detail.trim()) {
      throw new Error(payload.detail);
    }
    if (payload && Array.isArray(payload.detail) && payload.detail.length > 0) {
      throw new Error(payload.detail[0]?.msg || 'Invalid interview configuration.');
    }
    if (response.status === 503) {
      throw new Error('Gemini AI service is not configured. Please set GEMINI_API_KEY on the backend.');
    }
    if (response.status === 429) {
      throw new Error('Gemini API quota or rate limit exceeded. Please wait a moment and try again.');
    }
    if (response.status === 404) {
      throw new Error('The requested candidate profile or interview session was not found.');
    }
    throw new Error(`Interview request failed (HTTP ${response.status}). Please try again.`);
  }

  if (!payload || payload.success !== true) {
    throw new Error('The server returned an unexpected interview response.');
  }

  return payload;
}

export async function createInterviewSession(config) {
  return requestInterviewApi('/api/interviews', {
    method: 'POST',
    body: JSON.stringify(config),
  });
}

export async function getInterviewSession(sessionId) {
  return requestInterviewApi(`/api/interviews/${sessionId}`, {
    method: 'GET',
  });
}

export async function getInterviewHistory() {
  return requestInterviewApi('/api/interviews', {
    method: 'GET',
  });
}

export async function recordIntegrityEvent(sessionId, { eventType, details }) {
  return requestInterviewApi(`/api/interviews/${sessionId}/integrity-events`, {
    method: 'POST',
    body: JSON.stringify({
      event_type: eventType,
      details: details || null,
    }),
  });
}

export async function startLiveInterview(sessionId) {
  return requestInterviewApi(`/api/interviews/${sessionId}/live/start`, {
    method: 'POST',
  });
}

export async function submitLiveTurn(sessionId, answerText) {
  return requestInterviewApi(`/api/interviews/${sessionId}/live/turn`, {
    method: 'POST',
    body: JSON.stringify({ answer_text: answerText }),
  });
}

export async function endLiveInterview(sessionId) {
  return requestInterviewApi(`/api/interviews/${sessionId}/live/end`, {
    method: 'POST',
  });
}

export async function evaluateInterviewSession(sessionId) {
  return requestInterviewApi(`/api/interviews/${sessionId}/evaluate`, {
    method: 'POST',
  });
}

export async function getInterviewEvaluation(sessionId) {
  return requestInterviewApi(`/api/interviews/${sessionId}/evaluation`, {
    method: 'GET',
  });
}
