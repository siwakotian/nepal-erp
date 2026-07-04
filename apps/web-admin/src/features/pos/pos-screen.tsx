'use client';

import { Alert, Badge, Button, Card, Grid, Group, Loader, NumberInput, SimpleGrid, Stack, Text, TextInput, Title } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import type { ColDef } from 'ag-grid-community';
import { useMemo, useState } from 'react';
import { AgGridTable } from '../../components/tables/ag-grid-table';
import { PosTerminal } from '../../lib/api';
import { useErpStore } from '../../stores/use-erp-store';
import { usePosDashboard, useRegisterPosTerminal } from './use-pos-dashboard';

const cartRows = [
  { sku: 'ITEM-001', name: 'Retail Item', quantity: 2, rate: 500, total: 1000 },
  { sku: 'ITEM-002', name: 'VAT Item', quantity: 1, rate: 1130, total: 1130 },
];

const money = (value: string | number) =>
  Number(value).toLocaleString('en-NP', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const cartColumns: ColDef<(typeof cartRows)[number]>[] = [
  { field: 'sku', headerName: 'SKU' },
  { field: 'name', headerName: 'Item', minWidth: 180 },
  { field: 'quantity', headerName: 'Qty', type: 'numericColumn' },
  { field: 'rate', headerName: 'Rate', type: 'numericColumn', valueFormatter: ({ value }) => money(value ?? 0) },
  { field: 'total', headerName: 'Total', type: 'numericColumn', valueFormatter: ({ value }) => money(value ?? 0) },
];

const terminalColumns: ColDef<PosTerminal>[] = [
  { field: 'terminalId', headerName: 'Terminal ID', minWidth: 220 },
  { field: 'active', headerName: 'Active' },
  { field: 'lastSeenAt', headerName: 'Last Seen', valueFormatter: ({ value }) => String(value ?? '').slice(0, 19).replace('T', ' ') },
  { field: 'updatedAt', headerName: 'Updated', valueFormatter: ({ value }) => String(value ?? '').slice(0, 19).replace('T', ' ') },
];

export function PosScreen() {
  const tenantId = useErpStore((state) => state.company.tenantId);
  const { data: terminals, error, isLoading, refetch } = usePosDashboard(tenantId);
  const registerTerminal = useRegisterPosTerminal(tenantId);
  const [terminalId, setTerminalId] = useState('WEB-POS-01');
  const grandTotal = useMemo(() => cartRows.reduce((sum, row) => sum + row.total, 0), []);
  const activeTerminals = terminals?.filter((terminal) => terminal.active).length ?? 0;

  const syncTerminal = async () => {
    try {
      await registerTerminal.mutateAsync(terminalId.trim() || 'WEB-POS-01');
      notifications.show({ color: 'teal', title: 'POS sync complete', message: 'Terminal registered with server' });
    } catch (syncError) {
      notifications.show({
        color: 'red',
        title: 'POS sync failed',
        message: syncError instanceof Error ? syncError.message : 'Unable to register terminal',
      });
    }
  };

  return (
    <Stack id="pos" gap="md">
      <Group justify="space-between">
        <div>
          <Title order={2}>POS</Title>
          <Text c="dimmed">Offline-first counter screen with keyboard workflow and sync-ready local database.</Text>
        </div>
        <Group>
          <Badge color={activeTerminals > 0 ? 'teal' : 'gray'} size="lg">
            {activeTerminals} Active Terminal{activeTerminals === 1 ? '' : 's'}
          </Badge>
          <Button variant="light" onClick={() => refetch()}>Refresh</Button>
        </Group>
      </Group>

      {!tenantId ? <Alert color="yellow">Select or load a company before using POS.</Alert> : null}
      {error ? (
        <Alert color="red" title="Unable to load POS terminals">
          {error instanceof Error ? error.message : 'POS terminal request failed'}
        </Alert>
      ) : null}

      <Grid>
        <Grid.Col span={{ base: 12, lg: 8 }}>
          <Card withBorder radius="md">
            <Group mb="md" grow>
              <TextInput label="Barcode / SKU" placeholder="Ctrl + F to search" />
              <NumberInput label="Qty" min={1} defaultValue={1} />
              <Button mt={24}>Add Item</Button>
            </Group>
            <AgGridTable rows={cartRows} columns={cartColumns} height={320} />
          </Card>
        </Grid.Col>
        <Grid.Col span={{ base: 12, lg: 4 }}>
          <Stack>
            <Card withBorder radius="md">
              <Text c="dimmed">Grand Total</Text>
              <Title order={1}>NPR {money(grandTotal)}</Title>
            </Card>
            <Card withBorder radius="md">
              <Stack>
                <TextInput label="Terminal ID" value={terminalId} onChange={(event) => setTerminalId(event.currentTarget.value)} />
                <Button loading={registerTerminal.isPending} disabled={!tenantId} onClick={syncTerminal}>
                  Register / Sync Terminal
                </Button>
              </Stack>
            </Card>
            <SimpleGrid cols={2}>
              <Button size="lg">F8 Sales</Button>
              <Button size="lg" variant="light">F5 Payment</Button>
              <Button size="lg" variant="light">F6 Receipt</Button>
              <Button size="lg" color="red" variant="light">Esc Cancel</Button>
            </SimpleGrid>
          </Stack>
        </Grid.Col>
      </Grid>

      <Card withBorder radius="md">
        <Group justify="space-between" mb="md">
          <div>
            <Title order={3}>POS Terminals</Title>
            <Text size="sm" c="dimmed">Registered terminals and last sync heartbeat.</Text>
          </div>
          {isLoading ? <Loader size="sm" /> : null}
        </Group>
        <AgGridTable rows={terminals ?? []} columns={terminalColumns} height={300} />
      </Card>
    </Stack>
  );
}
