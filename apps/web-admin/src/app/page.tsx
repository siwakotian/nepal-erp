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
  const [selectedTenantId, setSelectedTenantId] = useState('');
  const [loading, setLoading] = useState(false);
  const [actionBusy, setActionBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const stored = window.localStorage.getItem(sessionKey);
    if (stored) setSession(JSON.parse(stored) as Session);
  }, []);

  const selectedTenant = data.tenants.find((tenant) => tenant.id === selectedTenantId) ?? data.tenants[0];
  const activeLicense = selectedTenant?.licenses?.[0];

  const moduleCards = useMemo(() => {
    if (!selectedTenant) {
      return data.modules.slice(0, 9).map((module) => ({
        key: module.key,
        name: module.name,
        enabled: module.defaultEnabled,
        label: module.defaultEnabled ? 'Default enabled' : 'Available add-on',
      }));
    }

    const enabledByKey = new Map(selectedTenant.tenantModules.map((module) => [module.module.key, module.enabled]));
    return data.modules.slice(0, 12).map((module) => {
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
      setSelectedTenantId((current) => current || tenants[0]?.id || '');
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
    setSelectedTenantId('');
  }

  async function changeTenantStatus(tenantId: string, active: boolean) {
    if (!session) return;
    setActionBusy(`tenant-${tenantId}`);
    setError('');
    setNotice('');
    try {
      await apiRequest(`/api/tenants/${tenantId}/${active ? 'activate' : 'deactivate'}`, session.token, {
        method: 'PATCH',
      });
      await loadDashboard(session.token);
      setNotice(active ? 'Company activated' : 'Company deactivated');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update company');
    } finally {
      setActionBusy('');
    }
  }

  async function toggleTenantModule(moduleKey: string, enabled: boolean) {
    if (!session || !selectedTenant) return;
    setActionBusy(`module-${moduleKey}`);
    setError('');
    setNotice('');
    try {
      await apiRequest('/api/developer/modules/tenant', session.token, {
        method: 'POST',
        body: JSON.stringify({
          tenantId: selectedTenant.id,
          moduleKey,
          enabled,
        }),
      });
      await loadDashboard(session.token);
      setNotice(enabled ? 'Module enabled' : 'Module disabled');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update module');
    } finally {
      setActionBusy('');
    }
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
              {formatDualDate(new Date(), '2083-03-18')} - {selectedTenant?.name ?? 'No tenant selected'}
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
        {notice ? <p className="success-text">{notice}</p> : null}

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

        <section className="section-block">
          <div className="section-heading">
            <div>
              <h2>Company Control</h2>
              <p className="muted">Switch tenant context, activate companies, and review plan limits.</p>
            </div>
            <select
              className="select-control"
              value={selectedTenant?.id ?? ''}
              onChange={(event) => setSelectedTenantId(event.target.value)}
            >
              {data.tenants.map((tenant) => (
                <option key={tenant.id} value={tenant.id}>
                  {tenant.name}
                </option>
              ))}
            </select>
          </div>

          <table className="table">
            <thead>
              <tr>
                <th>Company</th>
                <th>PAN/VAT</th>
                <th>Status</th>
                <th>License</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {data.tenants.map((tenant) => (
                <tr key={tenant.id}>
                  <td>{tenant.name}</td>
                  <td>{tenant.panVatNumber ?? '-'}</td>
                  <td>
                    <span className={tenant.status === 'ACTIVE' ? 'badge badge-ok' : 'badge'}>{tenant.status}</span>
                  </td>
                  <td>{tenant.licenses[0]?.plan?.name ?? 'Not assigned'}</td>
                  <td>
                    <button
                      className="small-button"
                      disabled={actionBusy === `tenant-${tenant.id}`}
                      onClick={() => changeTenantStatus(tenant.id, tenant.status !== 'ACTIVE')}
                    >
                      {tenant.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="section-block">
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

        <section className="section-block">
          <div className="section-heading">
            <div>
              <h2>Module Control</h2>
              <p className="muted">Enable or disable add-ons for the selected company.</p>
            </div>
          </div>

          <section className="grid">
            {moduleCards.map((module) => (
              <article className="card module-card" key={module.key}>
                <div>
                  <h3>{module.name}</h3>
                  <p className={module.enabled ? 'status' : 'muted'}>{module.label}</p>
                </div>
                <button
                  className={module.enabled ? 'toggle-button active' : 'toggle-button'}
                  disabled={!selectedTenant || actionBusy === `module-${module.key}`}
                  onClick={() => toggleTenantModule(module.key, !module.enabled)}
                  title={module.enabled ? 'Disable module' : 'Enable module'}
                >
                  {module.enabled ? 'On' : 'Off'}
                </button>
              </article>
            ))}
          </section>
        </section>

        {loading ? <p className="muted page-note">Loading latest platform data...</p> : null}
      </section>
    </main>
  );
}
