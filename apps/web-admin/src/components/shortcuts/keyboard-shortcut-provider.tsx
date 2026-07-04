'use client';

import { notifications } from '@mantine/notifications';
import { useHotkeys } from 'react-hotkeys-hook';
import { useErpStore } from '../../stores/use-erp-store';
import { CommandPalette } from './command-palette';
import { ShortcutHelpModal } from './shortcut-help-modal';

export function KeyboardShortcutProvider({ children }: { children: React.ReactNode }) {
  const setCommandPaletteOpen = useErpStore((state) => state.setCommandPaletteOpen);
  const setShortcutHelpOpen = useErpStore((state) => state.setShortcutHelpOpen);

  const announce = (message: string) => notifications.show({ title: 'Shortcut', message });

  useHotkeys('alt+s,f8', () => announce('Sales invoice workflow ready'));
  useHotkeys('alt+p,f9', () => announce('Purchase invoice workflow ready'));
  useHotkeys('alt+r,f6', () => announce('Receipt workflow ready'));
  useHotkeys('alt+v,f5', () => announce('Payment voucher workflow ready'));
  useHotkeys('alt+j,f7', () => announce('Journal voucher workflow ready'));
  useHotkeys('f2', () => announce('Change date'));
  useHotkeys('f4', () => announce('Contra voucher'));
  useHotkeys('ctrl+enter', () => announce('Save current form'));
  useHotkeys('ctrl+f', (event) => {
    event.preventDefault();
    announce('Search');
  });
  useHotkeys('ctrl+k', (event) => {
    event.preventDefault();
    setCommandPaletteOpen(true);
  });
  useHotkeys('shift+/', () => setShortcutHelpOpen(true));
  useHotkeys('esc', () => {
    setCommandPaletteOpen(false);
    setShortcutHelpOpen(false);
  });

  return (
    <>
      {children}
      <CommandPalette />
      <ShortcutHelpModal />
    </>
  );
}
