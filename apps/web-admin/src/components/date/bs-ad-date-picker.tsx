'use client';

import { Group, Select, TextInput } from '@mantine/core';
import { CalendarMode } from '../../types/erp';

interface BsAdDatePickerProps {
  label: string;
  value: string;
  bsValue?: string;
  mode: CalendarMode;
  onChange: (nextAdIso: string) => void;
  onModeChange?: (mode: CalendarMode) => void;
}

export function BsAdDatePicker({ label, value, bsValue, mode, onChange, onModeChange }: BsAdDatePickerProps) {
  return (
    <Group align="end" grow>
      {(mode === 'AD' || mode === 'BOTH') && (
        <TextInput label={`${label} A.D.`} type="date" value={value} onChange={(event) => onChange(event.currentTarget.value)} />
      )}
      {(mode === 'BS' || mode === 'BOTH') && <TextInput label={`${label} B.S.`} value={bsValue ?? ''} placeholder="2081-04-01" />}
      {onModeChange ? (
        <Select
          label="Calendar"
          data={[
            { value: 'BOTH', label: 'B.S. + A.D.' },
            { value: 'BS', label: 'B.S.' },
            { value: 'AD', label: 'A.D.' },
          ]}
          value={mode}
          onChange={(next) => onModeChange((next as CalendarMode) ?? 'BOTH')}
        />
      ) : null}
    </Group>
  );
}
