import { getApiBaseUrl } from './resumeApi';

const AUTH_TOKEN_KEY = 'cogniview_auth_token';

export function getStoredAuthToken() {
  if (typeof window === 'undefined') return null;
  return (
    window.sessionStorage.getItem(AUTH_TOKEN_KEY) ||
    window.localStorage.getItem(AUTH_TOKEN_KEY) ||
    null
  );
}

export function setStoredAuthToken(token, rememberMe = false) {
  if (typeof window === 'undefined') return;
  if (rememberMe) {
    window.localStorage.setItem(AUTH_TOKEN_KEY, token);
    window.sessionStorage.removeItem(AUTH_TOKEN_KEY);
  } else {
    window.sessionStorage.setItem(AUTH_TOKEN_KEY, token);
    window.localStorage.removeItem(AUTH_TOKEN_KEY);
  }
}

export function clearStoredAuthToken() {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(AUTH_TOKEN_KEY);
  window.sessionStorage.removeItem(AUTH_TOKEN_KEY);
}

async function requestAuthApi(path, options = {}, { useAuth = false } = {}) {
  const baseUrl = getApiBaseUrl().replace(/\/+$/, '');
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (useAuth) {
    const token = getStoredAuthToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  let response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new Error(
      `Unable to reach the backend server at ${baseUrl}. Please verify that the FastAPI server is running.`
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
      const err = new Error(payload.detail);
      err.status = response.status;
      throw err;
    }
    if (payload && Array.isArray(payload.detail) && payload.detail.length > 0) {
      const err = new Error(payload.detail[0]?.msg || 'Please check your input and try again.');
      err.status = response.status;
      throw err;
    }
    const err = new Error(`Authentication request failed (HTTP ${response.status}).`);
    err.status = response.status;
    throw err;
  }

  return payload;
}

export async function registerUser({ fullName, email, password, confirmPassword }) {
  const data = await requestAuthApi('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      full_name: fullName,
      email,
      password,
      confirm_password: confirmPassword,
    }),
  });
  setStoredAuthToken(data.access_token, false);
  return data;
}

export async function loginUser({ email, password, rememberMe }) {
  const data = await requestAuthApi('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      email,
      password,
      remember_me: Boolean(rememberMe),
    }),
  });
  setStoredAuthToken(data.access_token, Boolean(rememberMe));
  return data;
}

export async function logoutUser() {
  const token = getStoredAuthToken();
  try {
    if (token) {
      await requestAuthApi('/api/auth/logout', { method: 'POST' }, { useAuth: true });
    }
  } finally {
    clearStoredAuthToken();
  }
}

export async function fetchCurrentUser() {
  return requestAuthApi('/api/auth/me', { method: 'GET' }, { useAuth: true });
}

export async function updateAccountProfile({ fullName, headline, targetRole }) {
  return requestAuthApi(
    '/api/auth/me',
    {
      method: 'PATCH',
      body: JSON.stringify({
        full_name: fullName,
        headline: headline || null,
        target_role: targetRole || null,
      }),
    },
    { useAuth: true }
  );
}

export async function changeAccountPassword({ currentPassword, newPassword, confirmPassword }) {
  const data = await requestAuthApi(
    '/api/auth/change-password',
    {
      method: 'POST',
      body: JSON.stringify({
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      }),
    },
    { useAuth: true }
  );
  // Keep same storage persistence location as before
  const wasPersistent =
    typeof window !== 'undefined' && Boolean(window.localStorage.getItem(AUTH_TOKEN_KEY));
  setStoredAuthToken(data.access_token, wasPersistent);
  return data;
}

export async function requestPasswordReset(email) {
  return requestAuthApi('/api/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export async function resetPasswordWithToken({ token, newPassword, confirmPassword }) {
  return requestAuthApi('/api/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({
      token,
      new_password: newPassword,
      confirm_password: confirmPassword,
    }),
  });
}
