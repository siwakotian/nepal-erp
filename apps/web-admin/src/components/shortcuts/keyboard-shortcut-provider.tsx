'use client';

import { useHotkeys } from 'react-hotkeys-hook';
import { openWorkflow, submitActiveWorkflow } from '../../lib/workflow-navigation';
import { useErpStore } from '../../stores/use-erp-store';
import { CommandPalette } from './command-palette';
import { ShortcutHelpModal } from './shortcut-help-modal';

export function KeyboardShortcutProvider({ children }: { children: React.ReactNode }) {
  const setCommandPaletteOpen = useErpStore((state) => state.setCommandPaletteOpen);
  const setShortcutHelpOpen = useErpStore((state) => state.setShortcutHelpOpen);

  useHotkeys('alt+s,f8', () => openWorkflow('sales'));
  useHotkeys('alt+p,f9', () => openWorkflow('purchase'));
  useHotkeys('alt+r,f6', () => openWorkflow('receipt'));
  useHotkeys('alt+v,f5', () => openWorkflow('payment'));
  useHotkeys('alt+j,f7', () => openWorkflow('journal'));
  useHotkeys('f2', () => openWorkflow('accounting'));
  useHotkeys('f4', () => openWorkflow('contra'));
  useHotkeys('ctrl+enter', (event) => {
    event.preventDefault();
    submitActiveWorkflow();
  });
  useHotkeys('ctrl+f', (event) => {
    event.preventDefault();
    openWorkflow('reports');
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
