import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  apiClient,
  setActiveBranchRequiredHandler,
  setUnauthorizedHandler,
} from '@/lib/api';
import { saveStoredToken } from '@/context/auth/authStorage';
import { cn } from '@/lib/utils';

describe('API Interceptors & Utility Tests', () => {
  beforeEach(() => {
    localStorage.clear();
    setUnauthorizedHandler(null);
    setActiveBranchRequiredHandler(null);
  });

  it('attaches Bearer token from authStorage in request interceptor', async () => {
    const requestHandler = apiClient.interceptors.request.handlers[0].fulfilled;

    const withoutToken = await requestHandler({ headers: {} });
    expect(withoutToken.headers.Authorization).toBeUndefined();

    saveStoredToken('jwt-test-token');
    const withToken = await requestHandler({ headers: {} });
    expect(withToken.headers.Authorization).toBe('Bearer jwt-test-token');
  });

  it('invokes 401 unauthorized and 428 active-branch handlers in response interceptor', async () => {
    const responseRejected = apiClient.interceptors.response.handlers[0].rejected;
    const on401 = vi.fn();
    const on428 = vi.fn();

    setUnauthorizedHandler(on401);
    setActiveBranchRequiredHandler(on428);

    await expect(
      responseRejected({ response: { status: 401, data: { error: { message: 'Token expired' } } } }),
    ).rejects.toMatchObject({ statusCode: 401, message: 'Token expired' });
    expect(on401).toHaveBeenCalledTimes(1);

    await expect(
      responseRejected({
        response: {
          status: 428,
          data: { error: { code: 'ACTIVE_BRANCH_REQUIRED', message: 'Pilih cabang' } },
        },
      }),
    ).rejects.toMatchObject({ statusCode: 428, code: 'ACTIVE_BRANCH_REQUIRED' });
    expect(on428).toHaveBeenCalledTimes(1);
  });

  it('merges conditional Tailwind class names cleanly via cn()', () => {
    const showHidden = false;
    expect(cn('px-2', showHidden && 'hidden', 'px-4')).toBe('px-4');
  });
});
