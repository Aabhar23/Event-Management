import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { api } from '../../api.js';
import { Badge, Button, Card, cx, EmptyState, ErrorBox, Input, Modal, PageLoader, StatCard, StatusBadge, Textarea, useToast } from '../../components/ui.jsx';
import { fmtDate } from '../../lib/format.js';
import { useDocumentTitle, useFetch } from '../../lib/hooks.js';

function Orgs() {
  const toast = useToast();
  const { data, error, loading, reload, setData } = useFetch('/api/admin/organizations');
  const [q, setQ] = useState('');
  const [busyId, setBusyId] = useState('');

  async function toggle(o) {
    setBusyId(o.id);
    try {
      await api.patch(`/api/admin/organizations/${o.id}/active`, { is_active: !o.is_active });
      setData((d) => ({ organizations: d.organizations.map((x) => (x.id === o.id ? { ...x, is_active: !o.is_active } : x)) }));
      toast.success(o.is_active ? 'Organization deactivated' : 'Organization activated');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId('');
    }
  }

  if (loading && !data) return <PageLoader />;
  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  const rows = data.organizations.filter((o) => `${o.name} ${o.email}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div className="space-y-4">
      <div className="w-full sm:w-72"><Input placeholder="Search organizations..." value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search organizations" /></div>
      {rows.length === 0 ? <EmptyState title="No organizations found" /> : (
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-4 py-3">Organization</th><th className="px-4 py-3">Events</th><th className="px-4 py-3">Registrations</th><th className="px-4 py-3">Status</th><th className="px-4 py-3" /></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((o) => (
                <tr key={o.id}>
                  <td className="px-4 py-3"><p className="font-medium text-slate-900">{o.name}</p><p className="text-xs text-slate-500">{o.email} · {o.phone}</p></td>
                  <td className="px-4 py-3">{o.events}</td>
                  <td className="px-4 py-3">{o.registrations}</td>
                  <td className="px-4 py-3"><Badge color={o.is_active ? 'green' : 'red'}>{o.is_active ? 'Active' : 'Deactivated'}</Badge></td>
                  <td className="px-4 py-3 text-right"><Button size="sm" variant={o.is_active ? 'danger' : 'secondary'} loading={busyId === o.id} onClick={() => toggle(o)}>{o.is_active ? 'Deactivate' : 'Activate'}</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}

function Events() {
  const toast = useToast();
  const { data, error, loading, reload, setData } = useFetch('/api/admin/events');
  const [q, setQ] = useState('');
  const [target, setTarget] = useState(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  async function setTakedown(ev, takenDown, why = '') {
    setBusy(true);
    try {
      await api.patch(`/api/admin/events/${ev.id}/takedown`, { taken_down: takenDown, reason: why });
      setData((d) => ({ events: d.events.map((x) => (x.id === ev.id ? { ...x, taken_down: takenDown, taken_down_reason: takenDown ? why : null } : x)) }));
      toast.success(takenDown ? 'Event taken down' : 'Event restored');
      setTarget(null);
      setReason('');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (loading && !data) return <PageLoader />;
  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  const rows = data.events.filter((e) => `${e.name} ${e.organization_name}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div className="space-y-4">
      <div className="w-full sm:w-72"><Input placeholder="Search events..." value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search events" /></div>
      {rows.length === 0 ? <EmptyState title="No events found" /> : (
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-4 py-3">Event</th><th className="px-4 py-3">Organization</th><th className="px-4 py-3">Date</th><th className="px-4 py-3">Reg.</th><th className="px-4 py-3">Status</th><th className="px-4 py-3" /></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((e) => (
                <tr key={e.id}>
                  <td className="px-4 py-3"><p className="font-medium text-slate-900">{e.name}</p><a href={`/event/${e.slug}`} target="_blank" rel="noreferrer" className="text-xs text-brand-600 hover:underline">/event/{e.slug}</a>{e.taken_down_reason && <p className="text-xs text-red-600">Reason: {e.taken_down_reason}</p>}</td>
                  <td className="px-4 py-3">{e.organization_name}</td>
                  <td className="whitespace-nowrap px-4 py-3">{fmtDate(e.event_date)}</td>
                  <td className="px-4 py-3">{e.registrations}</td>
                  <td className="px-4 py-3"><StatusBadge status={e.status} takenDown={e.taken_down} /></td>
                  <td className="px-4 py-3 text-right">
                    {e.taken_down ? <Button size="sm" variant="secondary" onClick={() => setTakedown(e, false)}>Restore</Button> : <Button size="sm" variant="danger" onClick={() => setTarget(e)}>Take down</Button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
      <Modal open={!!target} onClose={() => setTarget(null)} title={`Take down "${target?.name}"?`} footer={<><Button variant="secondary" onClick={() => setTarget(null)}>Cancel</Button><Button variant="danger" loading={busy} onClick={() => setTakedown(target, true, reason)}>Take down</Button></>}>
        <p className="mb-3">The public page becomes unavailable and the organizer cannot republish it.</p>
        <Textarea rows={3} label="Reason (shown to the organizer)" value={reason} onChange={(e) => setReason(e.target.value)} />
      </Modal>
    </div>
  );
}

export default function AdminPanel() {
  useDocumentTitle('Admin');
  const navigate = useNavigate();
  const me = useFetch('/api/admin/auth/me');
  const overview = useFetch('/api/admin/overview');
  const [tab, setTab] = useState('orgs');

  if (me.loading && !me.data) return <PageLoader />;
  if (!me.data?.admin) return <Navigate to="/admin/login" replace />;

  async function logout() {
    await api.post('/api/admin/auth/logout').catch(() => {});
    navigate('/admin/login');
  }

  const o = overview.data;
  return (
    <div className="min-h-screen">
      <header className="bg-slate-900 text-white">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
          <span className="font-bold">Eventify Admin</span>
          <div className="flex items-center gap-3 text-sm"><span className="hidden text-slate-300 sm:inline">{me.data.admin.email}</span><Button variant="secondary" size="sm" onClick={logout}>Log out</Button></div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">
        <ErrorBox message={overview.error} onRetry={overview.reload} />
        {o && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Organizations" value={o.organizations} hint={`${o.active_organizations} active`} />
            <StatCard label="Events" value={o.events} hint={`${o.published_events} live`} />
            <StatCard label="Total registrations" value={o.registrations} />
            <StatCard label="Inactive organizations" value={o.organizations - o.active_organizations} />
          </div>
        )}
        <div className="inline-flex rounded-lg bg-slate-200 p-1" role="tablist">
          {[['orgs', 'Organizations'], ['events', 'Events']].map(([v, l]) => (
            <button key={v} role="tab" aria-selected={tab === v} onClick={() => setTab(v)} className={cx('rounded-md px-5 py-1.5 text-sm font-medium', tab === v ? 'bg-white shadow-sm' : 'text-slate-600')}>{l}</button>
          ))}
        </div>
        {tab === 'orgs' ? <Orgs /> : <Events />}
      </main>
    </div>
  );
}
