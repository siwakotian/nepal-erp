'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Anchor, Button, Card, PasswordInput, Stack, Text, TextInput, Title } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useMutation } from '@tanstack/react-query';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { apiBaseUrl, LoginResponse } from '../../lib/api';
import { useErpStore } from '../../stores/use-erp-store';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email'),
  password: z.string().min(1, 'Enter password'),
});

type LoginFormValue = z.infer<typeof loginSchema>;

async function loginRequest(values: LoginFormValue) {
  const response = await fetch(`${apiBaseUrl()}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(values),
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({ message: 'Login failed' }));
    throw new Error(Array.isArray(body.message) ? body.message.join(', ') : body.message);
  }

  return response.json() as Promise<LoginResponse>;
}

export function LoginScreen() {
  const setAuth = useErpStore((state) => state.setAuth);
  const setCompany = useErpStore((state) => state.setCompany);
  const form = useForm<LoginFormValue>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: 'superadmin@local.erp', password: 'ChangeMe123!' },
  });
  const mutation = useMutation({
    mutationFn: loginRequest,
    onSuccess: (result) => {
      setAuth({
        token: result.accessToken,
        refreshToken: result.refreshToken,
        email: result.user.email,
        tenantId: result.user.tenantId,
        isSuperadmin: result.user.isSuperadmin,
        permissions: result.user.permissions,
      });
      if (result.user.tenantId) setCompany({ tenantId: result.user.tenantId });
      notifications.show({ color: 'teal', title: 'Login success', message: 'ERP session started' });
    },
    onError: (error) => {
      notifications.show({
        color: 'red',
        title: 'Login failed',
        message: error instanceof Error ? error.message : 'Invalid credentials',
      });
    },
  });

  return (
    <main className="auth-shell">
      <Card withBorder radius="md" shadow="sm" p="xl" className="auth-card">
        <form onSubmit={form.handleSubmit((values) => mutation.mutate(values))}>
          <Stack>
            <div>
              <Title order={1}>Nepal ERP</Title>
              <Text c="dimmed">Sign in to developer and company administration.</Text>
            </div>

            <Controller
              control={form.control}
              name="email"
              render={({ field, fieldState }) => (
                <TextInput label="Email" type="email" error={fieldState.error?.message} autoComplete="email" {...field} />
              )}
            />
            <Controller
              control={form.control}
              name="password"
              render={({ field, fieldState }) => (
                <PasswordInput
                  label="Password"
                  error={fieldState.error?.message}
                  autoComplete="current-password"
                  {...field}
                />
              )}
            />

            <Button type="submit" loading={mutation.isPending}>
              Sign in
            </Button>

            <Text size="sm" c="dimmed">
              API: <Anchor>{apiBaseUrl()}</Anchor>
            </Text>
          </Stack>
        </form>
      </Card>
    </main>
  );
}
