'use client';

import { Badge, Card, Group, SimpleGrid, Stack, Text, Title } from '@mantine/core';
import { Building2, PackageCheck, ReceiptText, ShieldCheck } from 'lucide-react';

const controls = [
  { label: 'Branches', limit: '2', status: 'Within plan', owner: 'Superadmin', icon: Building2 },
  { label: 'VAT Billing', limit: 'IRD/CBMS-ready', status: 'Enabled', owner: 'Accounting', icon: ReceiptText },
  { label: 'POS Terminals', limit: '2', status: 'Offline sync ready', owner: 'License', icon: PackageCheck },
  { label: 'RBAC', limit: 'Module permissions', status: 'Enforced by API', owner: 'Developer Panel', icon: ShieldCheck },
];

export function DeveloperPanelDashboard() {
  return (
    <Stack id="developer-panel" gap="md">
      <Group justify="space-between" align="flex-start">
        <div>
          <Title order={1}>Developer Panel</Title>
          <Text c="dimmed">License, company, module, and compliance overview.</Text>
        </div>
        <Badge size="lg" color="teal">Active</Badge>
      </Group>

      <SimpleGrid cols={{ base: 1, sm: 2, lg: 4 }}>
        <Card withBorder radius="md" p="lg">
          <Text size="sm" fw={700}>Tenants</Text>
          <Title order={2}>1</Title>
          <Text size="sm" c="dimmed">Active companies</Text>
        </Card>
        <Card withBorder radius="md" p="lg">
          <Text size="sm" fw={700}>License</Text>
          <Title order={2}>Active</Title>
          <Text size="sm" c="dimmed">Grace period: 7 days</Text>
        </Card>
        <Card withBorder radius="md" p="lg">
          <Text size="sm" fw={700}>Calendar</Text>
          <Title order={2}>B.S. + A.D.</Title>
          <Text size="sm" c="dimmed">Company preference</Text>
        </Card>
        <Card withBorder radius="md" p="lg">
          <Text size="sm" fw={700}>Shortcut</Text>
          <Title order={2}>Ready</Title>
          <Text size="sm" c="dimmed">Ctrl+K command palette</Text>
        </Card>
      </SimpleGrid>

      <SimpleGrid cols={{ base: 1, md: 2 }}>
        {controls.map((control) => (
          <Card key={control.label} withBorder radius="md" p="md">
            <Group justify="space-between">
              <Group>
                <control.icon size={18} />
                <Text fw={700}>{control.label}</Text>
              </Group>
              <Badge variant="light">{control.status}</Badge>
            </Group>
            <Group mt="sm" justify="space-between">
              <Text size="sm" c="dimmed">Limit: {control.limit}</Text>
              <Text size="sm" c="dimmed">{control.owner}</Text>
            </Group>
          </Card>
        ))}
      </SimpleGrid>
    </Stack>
  );
}
