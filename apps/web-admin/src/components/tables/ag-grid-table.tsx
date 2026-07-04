'use client';

import { Box, Button, Group, Stack } from '@mantine/core';
import { Download } from 'lucide-react';
import { useRef } from 'react';
import { AgGridReact } from 'ag-grid-react';
import { AllCommunityModule, ModuleRegistry, type ColDef, type GridOptions } from 'ag-grid-community';

ModuleRegistry.registerModules([AllCommunityModule]);

interface AgGridTableProps<T extends object> {
  rows: T[];
  columns: ColDef<T>[];
  height?: number | string;
  options?: GridOptions<T>;
  exportFileName?: string;
}

export function AgGridTable<T extends object>({ rows, columns, height = 360, options, exportFileName }: AgGridTableProps<T>) {
  const gridRef = useRef<AgGridReact<T>>(null);

  return (
    <Stack gap="xs">
      {exportFileName ? (
        <Group justify="flex-end">
          <Button
            size="xs"
            variant="light"
            leftSection={<Download size={14} />}
            onClick={() => gridRef.current?.api.exportDataAsCsv({ fileName: exportFileName })}
          >
            Export CSV
          </Button>
        </Group>
      ) : null}
      <Box className="ag-theme-quartz erp-grid" style={{ height }}>
        <AgGridReact<T>
          ref={gridRef}
          rowData={rows}
          columnDefs={columns}
          defaultColDef={{ sortable: true, filter: true, resizable: true, flex: 1, minWidth: 120 }}
          animateRows
          pagination
          paginationPageSize={20}
          {...options}
        />
      </Box>
    </Stack>
  );
}
