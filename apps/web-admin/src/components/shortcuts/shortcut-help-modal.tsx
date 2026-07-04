'use client';

import { Kbd, Modal, SimpleGrid, Text } from '@mantine/core';
import { useErpStore } from '../../stores/use-erp-store';

const shortcutRows = [
  ['Alt + S', 'Sales Invoice'],
  ['Alt + P', 'Purchase Invoice'],
  ['Alt + R', 'Receipt'],
  ['Alt + V', 'Payment Voucher'],
  ['Alt + J', 'Journal Voucher'],
  ['F2', 'Change Date'],
  ['F4', 'Contra'],
  ['F5', 'Payment'],
  ['F6', 'Receipt'],
  ['F7', 'Journal'],
  ['F8', 'Sales'],
  ['F9', 'Purchase'],
  ['POS F5', 'Exact Cash'],
  ['POS F6', 'Post Receipt'],
  ['POS F8', 'Post Sale'],
  ['POS Alt + H', 'Hold Cart'],
  ['POS Alt + L', 'Recall Held Cart'],
  ['POS Alt + Z', 'Print Shift Summary'],
  ['Ctrl + Enter', 'Save'],
  ['Ctrl + F', 'Search'],
  ['Ctrl + K', 'Command Palette'],
  ['Esc', 'Back / Cancel'],
];

export function ShortcutHelpModal() {
  const opened = useErpStore((state) => state.ui.shortcutHelpOpen);
  const setOpen = useErpStore((state) => state.setShortcutHelpOpen);

  return (
    <Modal opened={opened} onClose={() => setOpen(false)} title="Keyboard Shortcuts" size="lg">
      <SimpleGrid cols={{ base: 1, sm: 2 }}>
        {shortcutRows.map(([shortcut, label]) => (
          <Text key={`${shortcut}-${label}`}>
            <Kbd>{shortcut}</Kbd> {label}
          </Text>
        ))}
      </SimpleGrid>
    </Modal>
  );
}
