import axios from 'axios';
import { HTTP_STATUS_MESSAGES } from '@/data/appConfig';
import { loadStoredToken } from '@/context/auth/authStorage';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

let onUnauthorizedCallback = null;
let onActiveBranchRequiredCallback = null;

/**
 * Register a callback invoked when the API returns 401 Unauthorized.
 */
export function setUnauthorizedHandler(handler) {
  onUnauthorizedCallback = handler;
}

/**
 * Register a callback invoked when the API returns 428 Active Branch Required.
 */
export function setActiveBranchRequiredHandler(handler) {
  onActiveBranchRequiredCallback = handler;
}

/**
 * Normalize Axios errors into a consistent UI-friendly shape.
 */
export function normalizeApiError(error) {
  if (!error.response) {
    return {
      statusCode: 0,
      code: 'NETWORK_ERROR',
      message: 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.',
      details: null,
      errors: null,
      isNetworkError: true,
    };
  }

  const { status, data } = error.response;
  const apiError = data?.error;
  const message =
    (apiError && typeof apiError.message === 'string' && apiError.message.trim()) ||
    (data && typeof data.message === 'string' && data.message.trim()) ||
    HTTP_STATUS_MESSAGES[status] ||
    'Terjadi kesalahan yang tidak diketahui.';

  return {
    statusCode: status,
    code: apiError?.code || null,
    message,
    details: apiError?.details || null,
    errors: apiError?.details || data?.errors || null,
    isNetworkError: false,
  };
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use(
  (config) => {
    const token = loadStoredToken();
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
    if (normalized.statusCode === 428 && typeof onActiveBranchRequiredCallback === 'function') {
      onActiveBranchRequiredCallback(normalized);
    }
    return Promise.reject(normalized);
  }
);
