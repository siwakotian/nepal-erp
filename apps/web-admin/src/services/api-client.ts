'use client';

import { QueryClient } from '@tanstack/react-query';
import { apiBaseUrl, type LoginResponse } from '../lib/api';
import { isAuthExpired, useErpStore } from '../stores/use-erp-store';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      networkMode: 'offlineFirst',
      retry: 2,
      staleTime: 30_000,
      gcTime: 10 * 60_000,
      refetchOnWindowFocus: false,
    },
    mutations: {
      networkMode: 'offlineFirst',
      retry: 1,
    },
  },
});

let refreshPromise: Promise<string | undefined> | null = null;

type ApiErrorBody = {
  message?: string | string[];
  error?: string;
  statusCode?: number;
};

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly body?: ApiErrorBody,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

function messageFromBody(body: ApiErrorBody, fallback: string) {
  if (Array.isArray(body.message)) return body.message.join('. ');
  if (typeof body.message === 'string') return body.message;
  if (typeof body.error === 'string') return body.error;
  return fallback;
}

async function readJsonBody(response: Response) {
  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) return undefined;
  return response.json().catch(() => undefined) as Promise<ApiErrorBody | undefined>;
}

function tokenExpiresAt(token: string) {
  const [, payload] = token.split('.');
  if (!payload) return undefined;
  try {
    const normalized = payload.replace(/-/g, '+').replace(/_/g, '/');
    const decoded = JSON.parse(window.atob(normalized)) as { exp?: number };
    return decoded.exp ? decoded.exp * 1000 : undefined;
  } catch {
    return undefined;
  }
}

function logoutExpired() {
  useErpStore.getState().logout();
  queryClient.clear();
}

async function refreshAccessToken() {
  const auth = useErpStore.getState().auth;
  if (!auth?.refreshToken) return undefined;

  refreshPromise ??= fetch(`${apiBaseUrl()}/api/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken: auth.refreshToken }),
  })
    .then(async (response) => {
      if (!response.ok) throw new Error('Session expired. Please sign in again.');
      const result = (await response.json()) as LoginResponse;
      useErpStore.getState().setAuth({
        token: result.accessToken,
        refreshToken: result.refreshToken,
        email: result.user.email,
        tenantId: result.user.tenantId,
        isSuperadmin: result.user.isSuperadmin,
        permissions: result.user.permissions,
        expiresAt: tokenExpiresAt(result.accessToken),
      });
      return result.accessToken;
    })
    .catch((error) => {
      logoutExpired();
      throw error;
    })
    .finally(() => {
      refreshPromise = null;
    });

  return refreshPromise;
}

async function currentAccessToken() {
  const auth = useErpStore.getState().auth;
  if (!auth) return undefined;
  if (isAuthExpired(auth)) return refreshAccessToken();
  return auth.token;
}

async function requestWithToken(path: string, init: RequestInit | undefined, token?: string) {
  return fetch(`${apiBaseUrl()}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init?.headers,
    },
  });
}

export async function erpFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const token = await currentAccessToken();
  let response = await requestWithToken(path, init, token);

  if (response.status === 401 && useErpStore.getState().auth?.refreshToken) {
    const refreshedToken = await refreshAccessToken();
    response = await requestWithToken(path, init, refreshedToken);
  }

  if (response.status === 401) {
    logoutExpired();
    throw new ApiError('Session expired. Please sign in again.', response.status);
  }

  if (!response.ok) {
    const body = await readJsonBody(response);
    throw new ApiError(messageFromBody(body ?? {}, response.statusText), response.status, body);
  }

  if (response.status === 204) return undefined as T;

  return response.json() as Promise<T>;
}
