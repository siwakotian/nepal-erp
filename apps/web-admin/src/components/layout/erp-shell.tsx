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
import { useEffect } from 'react';
import { useDeveloperDashboard } from '../../features/developer-panel/use-developer-dashboard';
import { useFiscalYears } from '../../hooks/use-fiscal-years';
import { useErpStore } from '../../stores/use-erp-store';
import { CalendarMode } from '../../types/erp';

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
  const selectedTenantId = useErpStore((state) => state.selectedTenantId);
  const setSelectedTenantId = useErpStore((state) => state.setSelectedTenantId);
  const setCompany = useErpStore((state) => state.setCompany);
  const setCalendarMode = useErpStore((state) => state.setCalendarMode);
  const setCommandPaletteOpen = useErpStore((state) => state.setCommandPaletteOpen);
  const toggleStoredScheme = useErpStore((state) => state.toggleColorScheme);
  const { colorScheme, setColorScheme } = useMantineColorScheme();
  const { data: dashboard } = useDeveloperDashboard();
  const { data: fiscalYears } = useFiscalYears(company.tenantId);
  const activeTenant = dashboard?.tenants.find((tenant) => tenant.id === company.tenantId);

  useEffect(() => {
    if (!fiscalYears?.length) return;
    const selectedYear =
      fiscalYears.find((year) => year.id === company.fiscalYearId) ??
      fiscalYears.find((year) => year.id === activeTenant?.defaultFiscalYearId) ??
      fiscalYears[0];
    if (!selectedYear) return;
    if (company.fiscalYearId !== selectedYear.id || company.fiscalYearLabel !== selectedYear.label) {
      setCompany({ fiscalYearId: selectedYear.id, fiscalYearLabel: selectedYear.label });
    }
  }, [activeTenant?.defaultFiscalYearId, company.fiscalYearId, company.fiscalYearLabel, fiscalYears, setCompany]);

  const toggleTheme = () => {
    const next = colorScheme === 'dark' ? 'light' : 'dark';
    setColorScheme(next);
    toggleStoredScheme();
  };

  const changeTenant = (tenantId: string | null) => {
    const tenant = dashboard?.tenants.find((entry) => entry.id === tenantId);
    if (!tenant) return;
    const firstBranch = tenant.branches?.[0];
    setSelectedTenantId(tenant.id);
    setCompany({
      tenantId: tenant.id,
      companyName: tenant.name,
      branchId: firstBranch?.id ?? '',
      branchName: firstBranch?.name ?? 'Main Branch',
      fiscalYearId: tenant.defaultFiscalYearId ?? '',
      fiscalYearLabel: '',
      calendarMode:
        tenant.defaultCalendar === 'AD' || tenant.defaultCalendar === 'BS' || tenant.defaultCalendar === 'BOTH'
          ? tenant.defaultCalendar
          : 'BOTH',
    });
  };

  const changeBranch = (branchId: string | null) => {
    const branch = activeTenant?.branches?.find((entry) => entry.id === branchId);
    if (!branch) return;
    setCompany({ branchId: branch.id, branchName: branch.name });
  };

  const changeFiscalYear = (fiscalYearId: string | null) => {
    const fiscalYear = fiscalYears?.find((entry) => entry.id === fiscalYearId);
    if (!fiscalYear) return;
    setCompany({ fiscalYearId: fiscalYear.id, fiscalYearLabel: fiscalYear.label });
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
            <Select
              w={180}
              size="xs"
              value={selectedTenantId || company.tenantId}
              data={dashboard?.tenants.map((tenant) => ({ value: tenant.id, label: tenant.name })) ?? []}
              onChange={changeTenant}
              aria-label="Company"
            />
            <Select
              w={140}
              size="xs"
              value={company.branchId}
              data={activeTenant?.branches?.map((branch) => ({ value: branch.id, label: branch.name })) ?? []}
              onChange={changeBranch}
              aria-label="Branch"
            />
            <Select
              w={110}
              size="xs"
              value={company.fiscalYearId}
              data={fiscalYears?.map((year) => ({ value: year.id, label: year.label })) ?? []}
              onChange={changeFiscalYear}
              aria-label="Fiscal year"
            />
            <Select
              w={120}
              size="xs"
              value={company.calendarMode}
              data={[
                { value: 'BOTH', label: 'B.S. + A.D.' },
                { value: 'BS', label: 'B.S.' },
                { value: 'AD', label: 'A.D.' },
              ]}
              onChange={(next) => setCalendarMode((next as CalendarMode) ?? 'BOTH')}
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
