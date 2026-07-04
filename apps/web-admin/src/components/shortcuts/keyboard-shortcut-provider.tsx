'use client';

import { useHotkeys } from 'react-hotkeys-hook';
import { cancelActiveWorkflow, openWorkflow, submitActiveWorkflow } from '../../lib/workflow-navigation';
import { useErpStore } from '../../stores/use-erp-store';
import { CommandPalette } from './command-palette';
import { ShortcutHelpModal } from './shortcut-help-modal';

export function KeyboardShortcutProvider({ children }: { children: React.ReactNode }) {
  const setCommandPaletteOpen = useErpStore((state) => state.setCommandPaletteOpen);
  const setShortcutHelpOpen = useErpStore((state) => state.setShortcutHelpOpen);

  useHotkeys('alt+s', () => openWorkflow('sales'));
  useHotkeys('f8', () => {
    if (document.getElementById('pos')) return;
    openWorkflow('sales');
  });
  useHotkeys('alt+p,f9', () => openWorkflow('purchase'));
  useHotkeys('alt+r', () => openWorkflow('receipt'));
  useHotkeys('f6', () => {
    if (document.getElementById('pos')) return;
    openWorkflow('receipt');
  });
  useHotkeys('alt+v', () => openWorkflow('payment'));
  useHotkeys('f5', () => {
    if (document.getElementById('pos')) return;
    openWorkflow('payment');
  });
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
  useHotkeys('esc', (event) => {
    event.preventDefault();
    const { commandPaletteOpen, shortcutHelpOpen } = useErpStore.getState().ui;
    setCommandPaletteOpen(false);
    setShortcutHelpOpen(false);
    if (!commandPaletteOpen && !shortcutHelpOpen) cancelActiveWorkflow();
  });

  return (
    <>
      {children}
      <CommandPalette />
      <ShortcutHelpModal />
    </>
  );
}
