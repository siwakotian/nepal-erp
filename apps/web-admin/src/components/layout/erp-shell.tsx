'use client';

import {
  ActionIcon,
  AppShell,
  Badge,
  Burger,
  Group,
  NavLink,
  Select,
  Text,
  Title,
  useMantineColorScheme,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { Building2, Command, LogOut, Moon, PanelLeft, ReceiptText, Sun, Warehouse } from 'lucide-react';
import { useErpStore } from '../../stores/use-erp-store';

const nav = [
  { label: 'Developer Panel', icon: PanelLeft, href: '#developer-panel' },
  { label: 'Accounting', icon: ReceiptText, href: '#accounting' },
  { label: 'Inventory', icon: Warehouse, href: '#inventory' },
  { label: 'POS', icon: Building2, href: '#pos' },
  { label: 'Reports', icon: ReceiptText, href: '#reports' },
];

export function ErpShell({ children }: { children: React.ReactNode }) {
  const [opened, { toggle }] = useDisclosure();
  const company = useErpStore((state) => state.company);
  const auth = useErpStore((state) => state.auth);
  const logout = useErpStore((state) => state.logout);
  const setCalendarMode = useErpStore((state) => state.setCalendarMode);
  const setCommandPaletteOpen = useErpStore((state) => state.setCommandPaletteOpen);
  const toggleStoredScheme = useErpStore((state) => state.toggleColorScheme);
  const { colorScheme, setColorScheme } = useMantineColorScheme();

  const toggleTheme = () => {
    const next = colorScheme === 'dark' ? 'light' : 'dark';
    setColorScheme(next);
    toggleStoredScheme();
  };

  return (
    <AppShell
      header={{ height: 64 }}
      navbar={{ width: 280, breakpoint: 'md', collapsed: { mobile: !opened } }}
      padding="md"
    >
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between">
          <Group>
            <Burger opened={opened} onClick={toggle} hiddenFrom="md" size="sm" />
            <Title order={3}>Nepal ERP</Title>
            <Badge color="teal" variant="light">
              {company.companyName}
            </Badge>
          </Group>
          <Group gap="sm">
            <Select w={120} size="xs" value={company.branchName} data={[company.branchName]} aria-label="Branch" />
            <Select w={110} size="xs" value={company.fiscalYearLabel} data={[company.fiscalYearLabel]} aria-label="Fiscal year" />
            <Select
              w={120}
              size="xs"
              value={company.calendarMode}
              data={[
                { value: 'BOTH', label: 'B.S. + A.D.' },
                { value: 'BS', label: 'B.S.' },
                { value: 'AD', label: 'A.D.' },
              ]}
              onChange={(next) => setCalendarMode((next as typeof company.calendarMode) ?? 'BOTH')}
              aria-label="Calendar mode"
            />
            <ActionIcon variant="light" onClick={() => setCommandPaletteOpen(true)} aria-label="Command palette">
              <Command size={18} />
            </ActionIcon>
            <ActionIcon variant="light" onClick={toggleTheme} aria-label="Toggle color mode">
              {colorScheme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </ActionIcon>
            <Text size="sm" fw={600}>
              {auth?.email ?? 'Admin'}
            </Text>
            <ActionIcon variant="light" color="red" onClick={logout} aria-label="Sign out">
              <LogOut size={18} />
            </ActionIcon>
          </Group>
        </Group>
      </AppShell.Header>

      <AppShell.Navbar p="md">
        <AppShell.Section>
          <Text size="xs" c="dimmed" fw={700} tt="uppercase" mb="xs">
            ERP Modules
          </Text>
        </AppShell.Section>
        <AppShell.Section grow>
          {nav.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.href}
                component="a"
                href={item.href}
                label={item.label}
                leftSection={<Icon size={18} />}
                variant="subtle"
              />
            );
          })}
        </AppShell.Section>
      </AppShell.Navbar>

      <AppShell.Main>{children}</AppShell.Main>
    </AppShell>
  );
}
