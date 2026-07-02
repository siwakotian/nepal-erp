'use client';

import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Building2, CalendarDays, LogOut, PackageCheck, ReceiptText, RefreshCw, ShieldCheck } from 'lucide-react';
import { useKeyboardShortcuts } from '../hooks/use-keyboard-shortcuts';
import { apiBaseUrl, apiRequest, LoginResponse, ModuleCatalogItem, Tenant } from '../lib/api';
import { formatDualDate } from '../lib/calendar';

interface Session {
  token: string;
  email: string;
  isSuperadmin: boolean;
}

interface DashboardData {
  tenants: Tenant[];
  modules: ModuleCatalogItem[];
}

const sessionKey = 'nepal-erp-session';

export default function Home() {
  const lastAction = useKeyboardShortcuts();
  const [session, setSession] = useState<Session | null>(null);
  const [email, setEmail] = useState('superadmin@local.erp');
  const [password, setPassword] = useState('ChangeMe123!');
  const [data, setData] = useState<DashboardData>({ tenants: [], modules: [] });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const stored = window.localStorage.getItem(sessionKey);
    if (stored) setSession(JSON.parse(stored) as Session);
  }, []);

  const selectedTenant = data.tenants[0];
  const activeLicense = selectedTenant?.licenses?.[0];

  const moduleCards = useMemo(() => {
    if (!selectedTenant) {
      return data.modules.slice(0, 6).map((module) => ({
        key: module.key,
        name: module.name,
        enabled: module.defaultEnabled,
        label: module.defaultEnabled ? 'Default enabled' : 'Available add-on',
      }));
    }

    const enabledByKey = new Map(selectedTenant.tenantModules.map((module) => [module.module.key, module.enabled]));
    return data.modules.slice(0, 9).map((module) => {
      const enabled = enabledByKey.get(module.key) ?? false;
      return {
        key: module.key,
        name: module.name,
        enabled,
        label: enabled ? 'Enabled' : module.category === 'INDUSTRY' ? 'Available add-on' : 'Disabled',
      };
    });
  }, [data.modules, selectedTenant]);

  const loadDashboard = useCallback(async (token: string) => {
    setLoading(true);
    setError('');
    try {
      const [tenants, modules] = await Promise.all([
        apiRequest<Tenant[]>('/api/tenants', token),
        apiRequest<ModuleCatalogItem[]>('/api/developer/modules', token),
      ]);
      setData({ tenants, modules });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (session) void loadDashboard(session.token);
  }, [loadDashboard, session]);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const response = await apiRequest<LoginResponse>('/api/auth/login', undefined, {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      const nextSession = {
        token: response.accessToken,
        email: response.user.email,
        isSuperadmin: response.user.isSuperadmin,
      };
      window.localStorage.setItem(sessionKey, JSON.stringify(nextSession));
      setSession(nextSession);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  function logout() {
    window.localStorage.removeItem(sessionKey);
    setSession(null);
    setData({ tenants: [], modules: [] });
  }

  if (!session) {
    return (
      <main className="login-shell">
        <form className="login-panel" onSubmit={login}>
          <div>
            <h1>Nepal ERP</h1>
            <p className="muted">Developer and superadmin access</p>
          </div>

          <label>
            Email
            <input value={email} onChange={(event) => setEmail(event.target.value)} type="email" autoComplete="email" />
          </label>

          <label>
            Password
            <input
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              type="password"
              autoComplete="current-password"
            />
          </label>

          {error ? <p className="error-text">{error}</p> : null}

          <button className="primary-button" disabled={loading} type="submit">
            {loading ? 'Signing in...' : 'Sign in'}
          </button>

          <p className="muted">API: {apiBaseUrl()}</p>
        </form>
      </main>
    );
  }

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
            <p className="muted">
              {formatDualDate(new Date(), '2083-03-18')} · {selectedTenant?.name ?? 'No tenant selected'}
            </p>
          </div>
          <div className="toolbar">
            <span className="muted">{session.email}</span>
            <button className="icon-button" title="Refresh" onClick={() => loadDashboard(session.token)}>
              <RefreshCw size={18} />
            </button>
            <button className="icon-button" title="Sign out" onClick={logout}>
              <LogOut size={18} />
            </button>
          </div>
        </div>

        {error ? <p className="error-text">{error}</p> : null}

        <section className="grid">
          <article className="card">
            <h2>Tenants</h2>
            <div className="metric">{data.tenants.filter((tenant) => tenant.status === 'ACTIVE').length}</div>
            <p className="muted">Active companies</p>
          </article>
          <article className="card">
            <h2>License</h2>
            <div className="metric">{activeLicense?.status ?? 'None'}</div>
            <p className="muted">Plan: {activeLicense?.plan?.name ?? 'Not assigned'}</p>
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
                <td>{activeLicense?.plan?.branchLimit ?? '-'}</td>
                <td className="status">{selectedTenant?.branches?.length ?? 0} configured</td>
                <td>Superadmin</td>
              </tr>
              <tr>
                <td><ReceiptText size={16} /> VAT Billing</td>
                <td>IRD/CBMS-ready</td>
                <td className="status">{selectedTenant?.panVatNumber ? 'PAN/VAT set' : 'Pending'}</td>
                <td>Accounting</td>
              </tr>
              <tr>
                <td><CalendarDays size={16} /> Calendar</td>
                <td>B.S. + A.D.</td>
                <td className="status">{selectedTenant?.defaultCalendar ?? 'BOTH'}</td>
                <td>Tenant</td>
              </tr>
              <tr>
                <td><PackageCheck size={16} /> POS Terminals</td>
                <td>{activeLicense?.plan?.posTerminalLimit ?? '-'}</td>
                <td className="status">Offline sync ready</td>
                <td>License</td>
              </tr>
              <tr>
                <td><ShieldCheck size={16} /> RBAC</td>
                <td>{activeLicense?.plan?.userLimit ?? '-'}</td>
                <td className="status">Enforced by API</td>
                <td>Developer Panel</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section className="grid" style={{ marginTop: 20 }}>
          {moduleCards.map((module) => (
            <article className="card" key={module.key}>
              <h3>{module.name}</h3>
              <p className={module.enabled ? 'status' : 'muted'}>{module.label}</p>
            </article>
          ))}
        </section>

        {loading ? <p className="muted page-note">Loading latest platform data...</p> : null}
      </section>
    </main>
  );
}
