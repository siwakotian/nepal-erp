'use client';

import { useEffect, useState } from 'react';

const keyMap = new Map<string, string>([
  ['alt+s', 'Sales Invoice'],
  ['alt+p', 'Purchase Invoice'],
  ['alt+r', 'Receipt'],
  ['alt+v', 'Payment Voucher'],
  ['alt+j', 'Journal Voucher'],
  ['f2', 'Change Date'],
  ['f4', 'Contra'],
  ['f5', 'Payment'],
  ['f6', 'Receipt'],
  ['f7', 'Journal'],
  ['f8', 'Sales'],
  ['f9', 'Purchase'],
  ['ctrl+enter', 'Save'],
  ['escape', 'Back/Cancel'],
]);

export function useKeyboardShortcuts() {
  const [lastAction, setLastAction] = useState('Ready');

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const parts = [];
      if (event.ctrlKey) parts.push('ctrl');
      if (event.altKey) parts.push('alt');
      parts.push(event.key.toLowerCase());
      const action = keyMap.get(parts.join('+'));
      if (action) {
        event.preventDefault();
        setLastAction(action);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return lastAction;
}
