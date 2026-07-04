'use client';

import { Modal, NavLink, Stack, TextInput } from '@mantine/core';
import { useMemo, useState } from 'react';
import { openWorkflow } from '../../lib/workflow-navigation';
import { useErpStore } from '../../stores/use-erp-store';
import { CommandPaletteItem } from '../../types/erp';

const commands: CommandPaletteItem[] = [
  { id: 'sales', label: 'Open Sales Invoice', shortcut: 'Alt + S', module: 'accounting' },
  { id: 'purchase', label: 'Open Purchase Invoice', shortcut: 'Alt + P', module: 'accounting' },
  { id: 'receipt', label: 'Post Receipt', shortcut: 'Alt + R', module: 'accounting' },
  { id: 'payment', label: 'Post Payment Voucher', shortcut: 'Alt + V', module: 'accounting' },
  { id: 'journal', label: 'Post Journal Voucher', shortcut: 'Alt + J', module: 'accounting' },
  { id: 'pos', label: 'Open POS Screen', shortcut: 'F8', module: 'pos' },
  { id: 'pos-bills', label: 'Open POS Bills', shortcut: '', module: 'pos' },
  { id: 'pos-stock', label: 'Open POS Stock', shortcut: '', module: 'pos' },
  { id: 'pos-shift', label: 'Open POS Shift Summary', shortcut: 'Alt + Z', module: 'pos' },
  { id: 'inventory', label: 'Open Inventory', shortcut: '', module: 'inventory' },
  { id: 'reports', label: 'Open Reports', shortcut: '', module: 'reports' },
];

export function CommandPalette() {
  const opened = useErpStore((state) => state.ui.commandPaletteOpen);
  const setOpen = useErpStore((state) => state.setCommandPaletteOpen);
  const [search, setSearch] = useState('');
  const filtered = useMemo(
    () => commands.filter((command) => command.label.toLowerCase().includes(search.toLowerCase())),
    [search],
  );

  return (
    <Modal opened={opened} onClose={() => setOpen(false)} title="Command Palette" size="lg">
      <Stack>
        <TextInput autoFocus placeholder="Search workflow, report, voucher..." value={search} onChange={(event) => setSearch(event.currentTarget.value)} />
        {filtered.map((command) => (
          <NavLink key={command.id} label={command.label} description={command.shortcut} onClick={() => openWorkflow(command.id)} />
        ))}
      </Stack>
    </Modal>
  );
}
