'use client';

import { MantineProvider } from '@mantine/core';
import { Notifications } from '@mantine/notifications';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '../../services/api-client';
import { useErpStore } from '../../stores/use-erp-store';
import { KeyboardShortcutProvider } from '../shortcuts/keyboard-shortcut-provider';

export function AppProviders({ children }: { children: React.ReactNode }) {
  const colorScheme = useErpStore((state) => state.ui.colorScheme);

  return (
    <QueryClientProvider client={queryClient}>
      <MantineProvider defaultColorScheme={colorScheme}>
        <Notifications position="top-right" />
        <KeyboardShortcutProvider>{children}</KeyboardShortcutProvider>
      </MantineProvider>
    </QueryClientProvider>
  );
}
