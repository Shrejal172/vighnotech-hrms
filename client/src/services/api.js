import axios from 'axios';
import { isTokenExpired } from '../utils/tokenUtils';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const PUBLIC_AUTH_PATHS = [
  '/auth/login',
  '/auth/register',
  '/auth/setup-account',
  '/auth/setup-account/verify'
];

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Add token to requests if available & not expired
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    const urlPath = (config.url || '').split('?')[0];
    const isPublicAuth = PUBLIC_AUTH_PATHS.some((p) => urlPath.endsWith(p));

    if (config.data instanceof FormData) {
      delete config.headers['Content-Type'];
    }

    if (token && !isPublicAuth) {
      if (isTokenExpired(token)) {
        window.dispatchEvent(new CustomEvent('auth:expired', { detail: { message: 'Your session has expired. Please sign in again.' } }));
        return Promise.reject(new axios.Cancel('Token expired'));
      }
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Handle 401 on protected endpoints WITHOUT swallowing login/register invalid-credential errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const urlPath = (error.config?.url || '').split('?')[0];
    const isPublicAuth = PUBLIC_AUTH_PATHS.some((p) => urlPath.endsWith(p));

    if (status === 401 && !isPublicAuth) {
      const hadToken = Boolean(localStorage.getItem('token'));
      localStorage.removeItem('token');
      localStorage.removeItem('user');

      if (hadToken) {
        window.dispatchEvent(
          new CustomEvent('auth:expired', {
            detail: {
              message: error.response?.data?.message || 'Your session has expired. Please sign in again.'
            }
          })
        );
      }
    }

    return Promise.reject(error);
  }
);

export default api;
