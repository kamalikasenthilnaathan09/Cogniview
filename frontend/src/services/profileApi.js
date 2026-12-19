import { getApiBaseUrl } from './resumeApi';

async function requestProfileApi(path, options = {}) {
  const baseUrl = getApiBaseUrl().replace(/\/+$/, '');
  let response;

  try {
    response = await fetch(`${baseUrl}${path}`, {
      headers: {
        'Content-Type': 'application/json',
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
      const firstMsg = payload.detail[0]?.msg || 'Invalid profile input.';
      throw new Error(firstMsg);
    }
    if (response.status === 503) {
      throw new Error('Gemini AI profiling is not configured yet. Please set GEMINI_API_KEY on the backend.');
    }
    if (response.status === 429) {
      throw new Error('Gemini API quota or rate limit exceeded. Please wait a moment and try again.');
    }
    if (response.status === 404) {
      throw new Error('The requested candidate profile could not be found.');
    }
    throw new Error(`Profile request failed (HTTP ${response.status}). Please try again.`);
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
