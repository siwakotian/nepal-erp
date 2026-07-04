'use client';

import { Badge, Button, Card, Grid, Group, NumberInput, SimpleGrid, Stack, Text, TextInput, Title } from '@mantine/core';
import type { ColDef } from 'ag-grid-community';
import { AgGridTable } from '../../components/tables/ag-grid-table';

const cartRows = [
  { sku: 'ITEM-001', name: 'Retail Item', quantity: 2, rate: 500, total: 1000 },
  { sku: 'ITEM-002', name: 'VAT Item', quantity: 1, rate: 1130, total: 1130 },
];

const cartColumns: ColDef<(typeof cartRows)[number]>[] = [
  { field: 'sku', headerName: 'SKU' },
  { field: 'name', headerName: 'Item', minWidth: 180 },
  { field: 'quantity', headerName: 'Qty', type: 'numericColumn' },
  { field: 'rate', headerName: 'Rate', type: 'numericColumn' },
  { field: 'total', headerName: 'Total', type: 'numericColumn' },
];

export function PosScreen() {
  return (
    <Stack id="pos" gap="md">
      <Group justify="space-between">
        <div>
          <Title order={2}>POS</Title>
          <Text c="dimmed">Offline-first counter screen with keyboard workflow and sync-ready local database.</Text>
        </div>
        <Badge color="teal" size="lg">Terminal Online</Badge>
      </Group>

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
              <Title order={1}>रु 2,130.00</Title>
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
    </Stack>
  );
}
