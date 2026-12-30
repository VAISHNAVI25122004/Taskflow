import axios from 'axios';

const AUTH_EXEMPT_PATHS = ['/auth/login', '/auth/register', '/auth/logout'];

let unauthorizedHandler = null;

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const requestUrl = error.config?.url || '';
    const isExempt = AUTH_EXEMPT_PATHS.some((path) => requestUrl.includes(path));

    if (status === 401 && !isExempt && typeof unauthorizedHandler === 'function') {
      unauthorizedHandler(error.response?.data?.message || 'Your session has expired.');
    }

    return Promise.reject(error);
  }
);

export function getApiErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  const data = error.response?.data;
  if (Array.isArray(data?.details) && data.details.length > 0) {
    return data.details.map((item) => item.message).join(' ');
  }
  return data?.message || fallback;
}

export default api;
