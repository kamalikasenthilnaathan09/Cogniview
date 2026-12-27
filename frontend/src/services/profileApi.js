import { getApiBaseUrl } from './resumeApi';
import { getStoredAuthToken } from './authApi';

async function requestProfileApi(path, options = {}) {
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
    let message = `Profile request failed (HTTP ${response.status}). Please try again.`;
    if (payload && typeof payload.detail === 'string' && payload.detail.trim()) {
      message = payload.detail;
    } else if (payload && Array.isArray(payload.detail) && payload.detail.length > 0) {
      message = payload.detail[0]?.msg || 'Invalid profile input.';
    } else if (response.status === 503) {
      message = 'Gemini AI profiling is not configured yet. Please set GEMINI_API_KEY on the backend.';
    } else if (response.status === 429) {
      message = 'Gemini API quota or rate limit exceeded. Please wait a moment and try again.';
    } else if (response.status === 404) {
      message = 'The requested candidate profile could not be found.';
    }
    const err = new Error(message);
    err.status = response.status;
    throw err;
  }

  if (!payload || payload.success !== true || !payload.profile || typeof payload.profile_id !== 'number') {
    throw new Error('The server returned an unexpected candidate profile response.');
  }

  return payload;
}

export async function extractCandidateProfile({ resumeText, filename, fileType }) {
  if (!resumeText || resumeText.trim().length < 20) {
    throw new Error('Extracted resume text is too short to generate a candidate profile.');
  }

  return requestProfileApi('/api/profiles/extract', {
    method: 'POST',
    body: JSON.stringify({
      resume_text: resumeText,
      filename: filename || null,
      file_type: fileType || null,
    }),
  });
}

export async function getLatestCandidateProfile() {
  return requestProfileApi('/api/profiles/latest', {
    method: 'GET',
  });
}

export async function getCandidateProfile(profileId) {
  return requestProfileApi(`/api/profiles/${profileId}`, {
    method: 'GET',
  });
}

export async function updateCandidateProfile(profileId, updates) {
  return requestProfileApi(`/api/profiles/${profileId}`, {
    method: 'PATCH',
    body: JSON.stringify(updates),
  });
}
