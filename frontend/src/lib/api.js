import axios from 'axios';
import { HTTP_STATUS_MESSAGES } from '@/data/appConfig';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api/v1';

let onUnauthorizedCallback = null;

/**
 * Register a callback invoked when the API returns 401 Unauthorized.
 */
export function setUnauthorizedHandler(handler) {
  onUnauthorizedCallback = handler;
}

/**
 * Normalize Axios errors into a consistent UI-friendly shape.
 */
export function normalizeApiError(error) {
  if (!error.response) {
    return {
      statusCode: 0,
      message: 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.',
      errors: null,
      isNetworkError: true,
    };
  }

  const { status, data } = error.response;
  const message =
    (data && typeof data.message === 'string' && data.message.trim()) ||
    HTTP_STATUS_MESSAGES[status] ||
    'Terjadi kesalahan yang tidak diketahui.';

  return {
    statusCode: status,
    message,
    errors: data?.errors || null,
    isNetworkError: false,
  };
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('ksu_access_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const normalized = normalizeApiError(error);
    if (normalized.statusCode === 401 && typeof onUnauthorizedCallback === 'function') {
      onUnauthorizedCallback();
    }
    return Promise.reject(normalized);
  }
);
