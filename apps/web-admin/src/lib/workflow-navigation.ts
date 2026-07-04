'use client';

import { notifications } from '@mantine/notifications';
import { useErpStore } from '../stores/use-erp-store';

const workflowTargets: Record<string, { targetId: string; label: string }> = {
  'developer-panel': { targetId: 'developer-panel', label: 'Developer Panel' },
  accounting: { targetId: 'accounting', label: 'Accounting' },
  sales: { targetId: 'invoice-workflow', label: 'Sales Invoice' },
  purchase: { targetId: 'invoice-workflow', label: 'Purchase Invoice' },
  receipt: { targetId: 'settlement-workflow', label: 'Receipt' },
  payment: { targetId: 'settlement-workflow', label: 'Payment Voucher' },
  journal: { targetId: 'journal-workflow', label: 'Journal Voucher' },
  contra: { targetId: 'journal-workflow', label: 'Contra Voucher' },
  reports: { targetId: 'reports', label: 'Reports' },
  inventory: { targetId: 'inventory', label: 'Inventory' },
  pos: { targetId: 'pos', label: 'POS' },
  'pos-bills': { targetId: 'pos-bills-register', label: 'POS Bills' },
  'pos-stock': { targetId: 'pos-stock-register', label: 'POS Stock' },
  'pos-shift': { targetId: 'pos-shift-summary', label: 'POS Shift Summary' },
};

export function openWorkflow(workflow: string) {
  const next = workflowTargets[workflow] ?? workflowTargets['developer-panel'];
  useErpStore.getState().setActiveWorkflow(workflow);
  useErpStore.getState().setCommandPaletteOpen(false);

  window.requestAnimationFrame(() => {
    document.getElementById(next.targetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  notifications.show({ title: 'Workflow', message: `${next.label} ready` });
}

export function submitActiveWorkflow() {
  const workflow = useErpStore.getState().ui.activeWorkflow;
  const form = document.querySelector<HTMLFormElement>(`form[data-erp-workflow-form="${workflow}"]`);

  if (!form) {
    openWorkflow(workflow);
    return;
  }

  form.requestSubmit();
}

export function cancelActiveWorkflow() {
  const workflow = useErpStore.getState().ui.activeWorkflow;
  const form = document.querySelector<HTMLFormElement>(`form[data-erp-workflow-form="${workflow}"]`);

  if (!form) {
    openWorkflow('accounting');
    return;
  }

  const resetButton = form.querySelector<HTMLButtonElement>('button[type="reset"]');
  if (resetButton) resetButton.click();
  else form.reset();
  notifications.show({ title: 'Workflow', message: 'Draft cancelled' });
}
