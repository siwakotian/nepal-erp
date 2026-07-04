'use client';

import { Alert, Badge, Button, Card, Group, Loader, SimpleGrid, Stack, Text, Title } from '@mantine/core';
import { Building2, PackageCheck, ReceiptText, ShieldCheck } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { useErpStore } from '../../stores/use-erp-store';
import { ErpModuleKey } from '../../types/erp';
import { useDeveloperDashboard } from './use-developer-dashboard';

const moduleKeys: ErpModuleKey[] = [
  'developer-panel',
  'tenants',
  'users',
  'roles-permissions',
  'accounting',
  'inventory',
  'pos',
  'hrms',
  'payroll',
  'crm',
  'reports',
  'school',
  'hospital',
  'restaurant',
  'retail',
  'construction',
  'legal',
];

function isModuleKey(value: string): value is ErpModuleKey {
  return moduleKeys.includes(value as ErpModuleKey);
}

export function DeveloperPanelDashboard() {
  const { data, error, isLoading, refetch } = useDeveloperDashboard();
  const selectedTenantId = useErpStore((state) => state.selectedTenantId);
  const setSelectedTenantId = useErpStore((state) => state.setSelectedTenantId);
  const setCompany = useErpStore((state) => state.setCompany);
  const setEnabledModules = useErpStore((state) => state.setEnabledModules);
  const selectedTenant = data?.tenants.find((tenant) => tenant.id === selectedTenantId) ?? data?.tenants[0];
  const activeLicense = selectedTenant?.licenses?.[0];
  const activeBranches = selectedTenant?.branches?.filter((branch) => branch.active).length ?? 0;
  const enabledModules = useMemo(
    () =>
      selectedTenant?.tenantModules
        ?.filter((entry) => entry.enabled && isModuleKey(entry.module.key))
        .map((entry) => entry.module.key as ErpModuleKey) ?? [],
    [selectedTenant?.tenantModules],
  );

  useEffect(() => {
    if (!selectedTenant) return;
    if (!selectedTenantId) setSelectedTenantId(selectedTenant.id);
    setCompany({
      tenantId: selectedTenant.id,
      companyName: selectedTenant.name,
      branchId: selectedTenant.branches?.[0]?.id ?? '',
      branchName: selectedTenant.branches?.[0]?.name ?? 'Main Branch',
      calendarMode:
        selectedTenant.defaultCalendar === 'AD' || selectedTenant.defaultCalendar === 'BS' || selectedTenant.defaultCalendar === 'BOTH'
          ? selectedTenant.defaultCalendar
          : 'BOTH',
    });
    setEnabledModules(['developer-panel', 'tenants', 'users', 'roles-permissions', ...enabledModules]);
  }, [enabledModules, selectedTenant, selectedTenantId, setCompany, setEnabledModules, setSelectedTenantId]);

  const controls = [
    {
      label: 'Branches',
      limit: activeLicense?.plan?.branchLimit?.toString() ?? '-',
      status: `${activeBranches} active`,
      owner: 'Superadmin',
      icon: Building2,
    },
    {
      label: 'VAT Billing',
      limit: 'IRD/CBMS-ready',
      status: selectedTenant?.panVatNumber ? 'PAN/VAT set' : 'Pending',
      owner: 'Accounting',
      icon: ReceiptText,
    },
    {
      label: 'POS Terminals',
      limit: activeLicense?.plan?.posTerminalLimit?.toString() ?? '-',
      status: 'Offline sync ready',
      owner: 'License',
      icon: PackageCheck,
    },
    {
      label: 'RBAC',
      limit: activeLicense?.plan?.userLimit?.toString() ?? '-',
      status: 'Enforced by API',
      owner: 'Developer Panel',
      icon: ShieldCheck,
    },
  ];

  if (isLoading) {
    return (
      <Stack id="developer-panel" align="center" py="xl">
        <Loader />
        <Text c="dimmed">Loading developer dashboard</Text>
      </Stack>
    );
  }

  return (
    <Stack id="developer-panel" gap="md">
      <Group justify="space-between" align="flex-start">
        <div>
          <Title order={1}>Developer Panel</Title>
          <Text c="dimmed">License, company, module, and compliance overview.</Text>
        </div>
        <Group>
          <Badge size="lg" color={selectedTenant?.status === 'ACTIVE' ? 'teal' : 'gray'}>
            {selectedTenant?.status ?? 'No company'}
          </Badge>
          <Button variant="light" onClick={() => refetch()}>
            Refresh
          </Button>
        </Group>
      </Group>

      {error ? (
        <Alert color="red" title="Unable to load dashboard">
          {error instanceof Error ? error.message : 'Dashboard request failed'}
        </Alert>
      ) : null}

      <SimpleGrid cols={{ base: 1, sm: 2, lg: 4 }}>
        <Card withBorder radius="md" p="lg">
          <Text size="sm" fw={700}>
            Tenants
          </Text>
          <Title order={2}>{data?.tenants.filter((tenant) => tenant.status === 'ACTIVE').length ?? 0}</Title>
          <Text size="sm" c="dimmed">
            Active companies
          </Text>
        </Card>
        <Card withBorder radius="md" p="lg">
          <Text size="sm" fw={700}>
            License
          </Text>
          <Title order={2}>{activeLicense?.status ?? 'None'}</Title>
          <Text size="sm" c="dimmed">
            Plan: {activeLicense?.plan?.name ?? 'Not assigned'}
          </Text>
        </Card>
        <Card withBorder radius="md" p="lg">
          <Text size="sm" fw={700}>
            Calendar
          </Text>
          <Title order={2}>{selectedTenant?.defaultCalendar ?? 'BOTH'}</Title>
          <Text size="sm" c="dimmed">
            Company preference
          </Text>
        </Card>
        <Card withBorder radius="md" p="lg">
          <Text size="sm" fw={700}>
            Modules
          </Text>
          <Title order={2}>{enabledModules.length}</Title>
          <Text size="sm" c="dimmed">
            Enabled for tenant
          </Text>
        </Card>
      </SimpleGrid>

      <SimpleGrid cols={{ base: 1, md: 2 }}>
        {controls.map((control) => {
          const Icon = control.icon;
          return (
            <Card key={control.label} withBorder radius="md" p="md">
              <Group justify="space-between">
                <Group>
                  <Icon size={18} />
                  <Text fw={700}>{control.label}</Text>
                </Group>
                <Badge variant="light">{control.status}</Badge>
              </Group>
              <Group mt="sm" justify="space-between">
                <Text size="sm" c="dimmed">
                  Limit: {control.limit}
                </Text>
                <Text size="sm" c="dimmed">
                  {control.owner}
                </Text>
              </Group>
            </Card>
          );
        })}
      </SimpleGrid>
    </Stack>
  );
}
