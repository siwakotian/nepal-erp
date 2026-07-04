'use client';

import { QueryClient } from '@tanstack/react-query';
import { apiBaseUrl } from '../lib/api';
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

export async function erpFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const auth = useErpStore.getState().auth;
  if (isAuthExpired(auth)) {
    useErpStore.getState().logout();
    queryClient.clear();
    throw new Error('Session expired. Please sign in again.');
  }

  const token = auth?.token;
  const response = await fetch(`${apiBaseUrl()}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init?.headers,
    },
  });

  if (response.status === 401) {
    useErpStore.getState().logout();
    queryClient.clear();
    throw new Error('Session expired. Please sign in again.');
  }

  if (!response.ok) {
    const body = await response.json().catch(() => ({ message: response.statusText }));
    throw new Error(Array.isArray(body.message) ? body.message.join(', ') : body.message);
  }

  return response.json() as Promise<T>;
}
