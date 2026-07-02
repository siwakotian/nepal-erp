'use client';

import { Building2, CalendarDays, PackageCheck, ReceiptText, RefreshCw, ShieldCheck } from 'lucide-react';
import { useKeyboardShortcuts } from '../hooks/use-keyboard-shortcuts';
import { formatDualDate } from '../lib/calendar';

const modules = [
  ['accounting', 'Financial Accounting', true],
  ['inventory', 'Inventory & Warehouse', true],
  ['pos', 'POS', true],
  ['school', 'School Management', false],
  ['hospital', 'Hospital & Pharmacy', false],
  ['legal', 'Lawyer Firm', false],
] as const;

export default function Home() {
  const lastAction = useKeyboardShortcuts();

  return (
    <main className="shell">
      <aside className="sidebar">
        <div className="brand">Nepal ERP</div>
        <nav className="nav" aria-label="Main">
          <button>Developer Panel</button>
          <button>Tenants</button>
          <button>Accounting</button>
          <button>Inventory</button>
          <button>POS</button>
          <button>Reports</button>
        </nav>
      </aside>

      <section className="main">
        <div className="topbar">
          <div>
            <h1>Developer Panel</h1>
            <p className="muted">{formatDualDate(new Date(), '2083-03-18')} · Demo Trading Pvt. Ltd.</p>
          </div>
          <div className="toolbar">
            <button className="icon-button" title="Refresh">
              <RefreshCw size={18} />
            </button>
            <button className="primary-button">Renew License</button>
          </div>
        </div>

        <section className="grid">
          <article className="card">
            <h2>Tenants</h2>
            <div className="metric">1</div>
            <p className="muted">Active companies</p>
          </article>
          <article className="card">
            <h2>License</h2>
            <div className="metric">Active</div>
            <p className="muted">Grace period: 7 days</p>
          </article>
          <article className="card">
            <h2>Shortcut</h2>
            <div className="metric">{lastAction}</div>
            <p className="muted">Alt+S, Alt+P, F5, F6, Ctrl+Enter</p>
          </article>
        </section>

        <section style={{ marginTop: 20 }}>
          <table className="table">
            <thead>
              <tr>
                <th>Control</th>
                <th>Limit</th>
                <th>Status</th>
                <th>Owner</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><Building2 size={16} /> Branches</td>
                <td>2</td>
                <td className="status">Within plan</td>
                <td>Superadmin</td>
              </tr>
              <tr>
                <td><ReceiptText size={16} /> VAT Billing</td>
                <td>IRD/CBMS-ready</td>
                <td className="status">Enabled</td>
                <td>Accounting</td>
              </tr>
              <tr>
                <td><CalendarDays size={16} /> Calendar</td>
                <td>B.S. + A.D.</td>
                <td className="status">Company default</td>
                <td>Tenant</td>
              </tr>
              <tr>
                <td><PackageCheck size={16} /> POS Terminals</td>
                <td>2</td>
                <td className="status">Offline sync ready</td>
                <td>License</td>
              </tr>
              <tr>
                <td><ShieldCheck size={16} /> RBAC</td>
                <td>Module permissions</td>
                <td className="status">Enforced by API</td>
                <td>Developer Panel</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section className="grid" style={{ marginTop: 20 }}>
          {modules.map(([key, name, enabled]) => (
            <article className="card" key={key}>
              <h3>{name}</h3>
              <p className={enabled ? 'status' : 'muted'}>{enabled ? 'Enabled' : 'Available add-on'}</p>
            </article>
          ))}
        </section>
      </section>
    </main>
  );
}
