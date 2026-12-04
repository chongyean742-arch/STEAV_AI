import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

export const TOKEN_KEY = 'storyhub_token';

export const api = axios.create({
  baseURL: API_BASE,
  timeout: 30000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export function getErrorMessage(err, fallback = 'Something went wrong. Please try again.') {
  if (!err) return fallback;
  return (
    err?.response?.data?.message ||
    err?.response?.data?.error ||
    err?.message ||
    fallback
  );
}

const RELEASE_URL_PREFIX = 'https://github.com/chongyean742-arch/STEAV_AI/releases/download/';

export function resolveMediaUrl(url) {
  if (!url || typeof url !== 'string') return '';
  const cleanUrl = url.trim();
  const backendOrigin = import.meta.env.VITE_MEDIA_ORIGIN || '';
  if (cleanUrl.startsWith(RELEASE_URL_PREFIX)) {
    return `${backendOrigin}/api/media/stream?url=${encodeURIComponent(cleanUrl)}`;
  }
  if (cleanUrl.startsWith('http://') || cleanUrl.startsWith('https://') || cleanUrl.startsWith('blob:')) {
    return cleanUrl;
  }
  return `${backendOrigin}${cleanUrl}`;
}
