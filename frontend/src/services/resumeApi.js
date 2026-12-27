import { getStoredAuthToken } from './authApi';

const DEFAULT_API_BASE_URL = 'http://127.0.0.1:8000';

export function getApiBaseUrl() {
  const configured = import.meta.env.VITE_API_BASE_URL;
  return (configured && configured.trim()) || DEFAULT_API_BASE_URL;
}

function getAuthHeaders() {
  const token = getStoredAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/**
 * Upload a resume File (PDF or DOCX) to the FastAPI parsing endpoint
 * and return the extracted text payload.
 */
export async function parseResumeFile(file) {
  if (!file) {
    throw new Error('Please select a PDF or DOCX resume before continuing.');
  }

  const formData = new FormData();
  formData.append('file', file);

  const baseUrl = getApiBaseUrl().replace(/\/+$/, '');
  let response;

  try {
    response = await fetch(`${baseUrl}/api/resumes/parse`, {
      method: 'POST',
      body: formData,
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
    const serverMessage =
      payload && typeof payload.detail === 'string' ? payload.detail : '';
    if (serverMessage) {
      throw new Error(serverMessage);
    }
    if (response.status === 413) {
      throw new Error('The selected file exceeds the 10 MB maximum size limit.');
    }
    if (response.status === 415) {
      throw new Error('Unsupported file format. Please upload a PDF or DOCX file.');
    }
    throw new Error(`Resume analysis failed (HTTP ${response.status}). Please try another file.`);
  }

  if (!payload || payload.success !== true || typeof payload.extracted_text !== 'string') {
    throw new Error('The server returned an unexpected response while parsing your resume.');
  }

  return payload;
}

/**
 * Evaluate extracted resume text via POST /api/resumes/analyze.
 */
export async function analyzeResumeContent({ resumeText, filename, fileType }) {
  if (!resumeText || typeof resumeText !== 'string' || resumeText.trim().length < 20) {
    throw new Error('Extracted resume text is too short to evaluate.');
  }

  const baseUrl = getApiBaseUrl().replace(/\/+$/, '');
  let response;

  try {
    response = await fetch(`${baseUrl}/api/resumes/analyze`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(),
      },
      body: JSON.stringify({
        resume_text: resumeText,
        filename: filename || null,
        file_type: fileType || null,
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
    const serverMessage =
      payload && typeof payload.detail === 'string' ? payload.detail : '';
    if (serverMessage) {
      throw new Error(serverMessage);
    }
    if (response.status === 401) {
      throw new Error('Please log in to run AI resume analysis.');
    }
    if (response.status === 429) {
      throw new Error('Gemini API rate limit reached. Please wait a moment and try again.');
    }
    if (response.status === 502 || response.status === 503) {
      throw new Error('AI resume analysis is temporarily unavailable. Please try again.');
    }
    throw new Error(`AI resume analysis failed (HTTP ${response.status}).`);
  }

  if (!payload || payload.success !== true || !payload.analysis) {
    throw new Error('The server returned an unexpected response during AI resume analysis.');
  }

  return payload;
}
