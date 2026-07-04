'use client';

import { QueryClient } from '@tanstack/react-query';
import { apiBaseUrl, LoginResponse } from '../lib/api';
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
    throw new Error('Session expired. Please sign in again.');
  }

  if (!response.ok) {
    const body = await response.json().catch(() => ({ message: response.statusText }));
    throw new Error(Array.isArray(body.message) ? body.message.join(', ') : body.message);
  }

  return response.json() as Promise<T>;
}
