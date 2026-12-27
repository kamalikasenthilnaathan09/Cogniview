import { getApiBaseUrl } from './resumeApi';
import { getStoredAuthToken } from './authApi';

/**
 * Compare the authenticated user's saved candidate profile against a job description.
 */
export async function analyzeJobMatch({
  jobTitle,
  companyName,
  jobDescription,
  profileId,
}) {
  const cleanedJd = typeof jobDescription === 'string' ? jobDescription.trim() : '';
  if (cleanedJd.length < 30) {
    throw new Error('Please paste a job description of at least 30 characters.');
  }
  if (cleanedJd.length > 25000) {
    throw new Error('Job description must be 25,000 characters or fewer.');
  }

  const baseUrl = getApiBaseUrl().replace(/\/+$/, '');
  const token = getStoredAuthToken();
  let response;

  try {
    response = await fetch(`${baseUrl}/api/jd/match`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        job_title: jobTitle?.trim() || null,
        company_name: companyName?.trim() || null,
        job_description: cleanedJd,
        ...(typeof profileId === 'number' ? { profile_id: profileId } : {}),
      }),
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
    let message = `Job match analysis failed (HTTP ${response.status}). Please try again.`;
    if (payload && typeof payload.detail === 'string' && payload.detail.trim()) {
      message = payload.detail;
    } else if (payload && Array.isArray(payload.detail) && payload.detail.length > 0) {
      message = payload.detail[0]?.msg || 'Invalid job description input.';
    } else if (response.status === 401) {
      message = 'Please log in to run Job Description Matching.';
    } else if (response.status === 404) {
      message = 'No saved candidate profile found. Please analyze a resume in Resume Analyzer first.';
    } else if (response.status === 429) {
      message = 'Gemini API rate limit reached. Please wait a moment and try again.';
    } else if (response.status === 502 || response.status === 503) {
      message = 'AI job matching is temporarily unavailable. Please try again shortly.';
    }
    const err = new Error(message);
    err.status = response.status;
    throw err;
  }

  if (!payload || payload.success !== true || !payload.match) {
    throw new Error('The server returned an unexpected response during job matching.');
  }

  return payload;
}
