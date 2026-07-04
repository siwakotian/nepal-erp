'use client';

import { Box } from '@mantine/core';
import { AgGridReact } from 'ag-grid-react';
import { AllCommunityModule, ModuleRegistry, type ColDef, type GridOptions } from 'ag-grid-community';

ModuleRegistry.registerModules([AllCommunityModule]);

interface AgGridTableProps<T extends object> {
  rows: T[];
  columns: ColDef<T>[];
  height?: number | string;
  options?: GridOptions<T>;
}

export function AgGridTable<T extends object>({ rows, columns, height = 360, options }: AgGridTableProps<T>) {
  return (
    <Box className="ag-theme-quartz erp-grid" style={{ height }}>
      <AgGridReact<T>
        rowData={rows}
        columnDefs={columns}
        defaultColDef={{ sortable: true, filter: true, resizable: true, flex: 1, minWidth: 120 }}
        animateRows
        pagination
        paginationPageSize={20}
        {...options}
      />
    </Box>
  );
}
