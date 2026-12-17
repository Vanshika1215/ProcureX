import axios from 'axios';

const API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD ? '/api/v1' : 'http://localhost:5000/api/v1');
const MUTATING_METHODS = new Set(['post', 'put', 'patch', 'delete']);

export function getCookie(name) {
  const cookies = document.cookie ? document.cookie.split(';') : [];
  for (const part of cookies) {
    const trimmed = part.trim();
    if (trimmed.startsWith(`${name}=`)) {
      return decodeURIComponent(trimmed.slice(name.length + 1));
    }
  }
  return '';
}

export function extractApiError(error) {
  const data = error?.response?.data;
  if (data && typeof data === 'object') {
    return {
      message: data.message || 'Request failed. Please try again.',
      code: data.code || 'API_ERROR',
      details: data.details || null,
      status: error.response?.status || 500
    };
  }
  return {
    message: error?.message || 'Unable to connect to ProcureX server.',
    code: 'NETWORK_ERROR',
    details: null,
    status: error?.response?.status || 0
  };
}

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json'
  }
});

apiClient.interceptors.request.use((config) => {
  const method = String(config.method || 'get').toLowerCase();
  if (MUTATING_METHODS.has(method)) {
    const csrfToken = getCookie('procurex_csrf');
    if (csrfToken) {
      config.headers['x-csrf-token'] = csrfToken;
    }
  }
  return config;
});

export default apiClient;
