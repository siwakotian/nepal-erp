'use client';

import { Button, Card, Grid, Group, NumberInput, Select, SimpleGrid, Stack, Text, TextInput, Title } from '@mantine/core';
import type { ColDef } from 'ag-grid-community';
import { SubmitHandler, useFormContext } from 'react-hook-form';
import { z } from 'zod';
import { BsAdDatePicker } from '../../components/date/bs-ad-date-picker';
import { FormShell } from '../../components/forms/form-shell';
import { AgGridTable } from '../../components/tables/ag-grid-table';
import { useErpStore } from '../../stores/use-erp-store';

const invoiceSchema = z.object({
  invoiceNo: z.string().min(1, 'Invoice number is required'),
  kind: z.enum(['sales', 'purchase']),
  dateAd: z.string().min(1),
  party: z.string().min(1),
  item: z.string().min(1),
  quantity: z.coerce.number().positive(),
  rate: z.coerce.number().nonnegative(),
  vatRate: z.coerce.number().nonnegative(),
});

type InvoiceFormValue = z.infer<typeof invoiceSchema>;

const ledgerRows = [
  { voucherNo: 'SI-001', dateAd: '2026-07-17', account: '1100 - Trade Receivable', debit: 11300, credit: 0, balance: 11300 },
  { voucherNo: 'RV-001', dateAd: '2026-07-18', account: '1000 - Cash', debit: 11300, credit: 0, balance: 22600 },
  { voucherNo: 'PV-001', dateAd: '2026-07-19', account: '2100 - Vendor Payable', debit: 0, credit: 7200, balance: 15400 },
];

const ledgerColumns: ColDef<(typeof ledgerRows)[number]>[] = [
  { field: 'dateAd', headerName: 'Date A.D.' },
  { field: 'voucherNo', headerName: 'Voucher' },
  { field: 'account', headerName: 'Account', minWidth: 220 },
  { field: 'debit', headerName: 'Debit', type: 'numericColumn' },
  { field: 'credit', headerName: 'Credit', type: 'numericColumn' },
  { field: 'balance', headerName: 'Balance', type: 'numericColumn' },
];

function InvoiceFields() {
  const { register, setValue, watch } = useFormContext<InvoiceFormValue>();
  const calendarMode = useErpStore((state) => state.company.calendarMode);
  const dateAd = watch('dateAd');

  return (
    <Grid>
      <Grid.Col span={{ base: 12, sm: 3 }}>
        <Select
          label="Voucher type"
          data={[
            { value: 'sales', label: 'Sales Invoice' },
            { value: 'purchase', label: 'Purchase Invoice' },
          ]}
          defaultValue="sales"
          onChange={(value) => setValue('kind', (value as InvoiceFormValue['kind']) ?? 'sales')}
        />
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 3 }}>
        <TextInput label="Invoice no." {...register('invoiceNo')} />
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 6 }}>
        <BsAdDatePicker label="Invoice date" value={dateAd} bsValue="2083-04-01" mode={calendarMode} onChange={(next) => setValue('dateAd', next)} />
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 4 }}>
        <TextInput label="Customer / Vendor" {...register('party')} />
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 4 }}>
        <TextInput label="Item" {...register('item')} />
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 2 }}>
        <NumberInput label="Qty" min={0.001} onChange={(value) => setValue('quantity', Number(value) || 0)} />
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 2 }}>
        <NumberInput label="Rate" min={0} onChange={(value) => setValue('rate', Number(value) || 0)} />
      </Grid.Col>
    </Grid>
  );
}

export function AccountingDashboard() {
  const onSubmit: SubmitHandler<InvoiceFormValue> = () => undefined;

  return (
    <Stack id="accounting" gap="md">
      <Group justify="space-between">
        <div>
          <Title order={2}>Accounting</Title>
          <Text c="dimmed">Voucher entry, invoicing, VAT books, ledgers, and financial reports.</Text>
        </div>
        <Group>
          <Button variant="light">Receipt</Button>
          <Button variant="light">Payment</Button>
          <Button>Journal</Button>
        </Group>
      </Group>

      <SimpleGrid cols={{ base: 1, sm: 3 }}>
        <Card withBorder radius="md"><Text c="dimmed">Receivable</Text><Title order={3}>रु 113,000.00</Title></Card>
        <Card withBorder radius="md"><Text c="dimmed">Payable</Text><Title order={3}>रु 72,000.00</Title></Card>
        <Card withBorder radius="md"><Text c="dimmed">VAT Payable</Text><Title order={3}>रु 14,690.00</Title></Card>
      </SimpleGrid>

      <FormShell
        schema={invoiceSchema}
        defaultValues={{ invoiceNo: '', kind: 'sales', dateAd: '2026-07-17', party: '', item: '', quantity: 1, rate: 0, vatRate: 13 }}
        submitLabel="Post Invoice"
        onSubmit={onSubmit}
      >
        <InvoiceFields />
      </FormShell>

      <Card withBorder radius="md" id="reports">
        <Group justify="space-between" mb="md">
          <Title order={3}>Ledger</Title>
          <Text size="sm" c="dimmed">AG Grid wrapper for ledger, trial balance, VAT books, registers, and MIS reports.</Text>
        </Group>
        <AgGridTable rows={ledgerRows} columns={ledgerColumns} />
      </Card>
    </Stack>
  );
}
