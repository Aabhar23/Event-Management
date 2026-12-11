import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../api.js';
import { Badge, Button, Card, ConfirmDialog, ErrorBox, PageLoader, StatCard, useToast } from '../../components/ui.jsx';
import { fmtDate, fmtDateTime, fmtShortDate, fmtTime, publicUrl, REASON_TEXT } from '../../lib/format.js';
import { useFetch } from '../../lib/hooks.js';
import { useEvent } from './EventLayout.jsx';

function RegistrationsChart({ data }) {
  if (!data.length) return <p className="py-8 text-center text-sm text-slate-500">No registrations yet.</p>;
  const rows = data.slice(-30);
  const max = Math.max(...rows.map((r) => r.count));
  return (
    <div>
      <div className="flex h-36 items-end gap-1" role="img" aria-label="Registrations per day">
        {rows.map((r) => (
          <div key={r.date} className="group relative flex h-full flex-1 items-end">
            <div className="w-full rounded-t bg-brand-500 transition group-hover:bg-brand-700" style={{ height: `${Math.max(6, (r.count / max) * 100)}%` }} />
            <span className="pointer-events-none absolute -top-7 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded bg-slate-900 px-2 py-1 text-xs text-white group-hover:block">{r.date}: {r.count}</span>
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-xs text-slate-400"><span>{rows[0].date}</span><span>{rows[rows.length - 1].date}</span></div>
    </div>
  );
}

export default function Overview() {
  const { bundle, setBundle } = useEvent();
  const { event, tickets, registration } = bundle;
  const navigate = useNavigate();
  const toast = useToast();
  const stats = useFetch(`/api/events/${event.id}/stats`);
  const [busy, setBusy] = useState('');
  const [confirm, setConfirm] = useState(null);

  const url = publicUrl(event.slug);
  const hasContent = event.page?.sections?.some((s) => s.enabled);
  const steps = [
    ['Event details added', true, 'settings'],
    ['Landing page customised', hasContent, 'page'],
    ['Registration form ready', true, 'form'],
    ['Ticket categories set', tickets.length > 0, 'tickets'],
    ['Published', event.status === 'published', null],
  ];

  async function act(action, successMsg) {
    setBusy(action);
    try {
      const next = await api.post(`/api/events/${event.id}/${action}`);
      setBundle(next);
      stats.reload();
      toast.success(successMsg);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy('');
      setConfirm(null);
    }
  }

  async function remove() {
    setBusy('delete');
    try {
      await api.del(`/api/events/${event.id}`);
      toast.success('Event deleted');
      navigate('/app/events', { replace: true });
    } catch (err) {
      toast.error(err.message);
      setBusy('');
      setConfirm(null);
    }
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Link copied');
    } catch {
      toast.error('Could not copy. Select the link and copy it manually.');
    }
  };

  const s = stats.data;
  const isLive = event.status === 'published';

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <h2 className="font-semibold">Public link</h2>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded-lg bg-slate-100 px-3 py-2 text-sm">{url}</code>
            <Button variant="secondary" size="sm" onClick={copy}>Copy</Button>
          </div>
          <p className="mt-2 text-sm text-slate-500">
            {isLive ? (registration.open ? 'Live. Anyone with the link can register.' : `Live, but ${REASON_TEXT[registration.reason]?.toLowerCase() || 'registrations are not open'}`) : event.status === 'cancelled' ? 'This event is cancelled.' : 'Not public yet. Publish the event to activate this link.'}
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            {(event.status === 'draft' || event.status === 'unpublished') && !event.taken_down && (
              <Button loading={busy === 'publish'} onClick={() => act('publish', 'Event published')}>Publish event</Button>
            )}
            {isLive && <Button variant="secondary" loading={busy === 'unpublish'} onClick={() => act('unpublish', 'Event unpublished')}>Unpublish</Button>}
            {event.status !== 'cancelled' && (event.registration_closed ? (
              <Button variant="secondary" loading={busy === 'reopen-registration'} onClick={() => act('reopen-registration', 'Registrations reopened')}>Reopen registrations</Button>
            ) : (
              <Button variant="secondary" loading={busy === 'close-registration'} onClick={() => act('close-registration', 'Registrations closed')}>Close registrations</Button>
            ))}
            {(event.status === 'published' || event.status === 'unpublished') && <Button variant="secondary" onClick={() => setConfirm('cancel')}>Cancel event</Button>}
            <Button variant="danger" onClick={() => setConfirm('delete')}>Delete</Button>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="font-semibold">Setup checklist</h2>
          <ul className="mt-3 space-y-2.5">
            {steps.map(([label, done, to]) => (
              <li key={label} className="flex items-center gap-2 text-sm">
                <span className={`flex h-5 w-5 items-center justify-center rounded-full text-xs ${done ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-400'}`}>{done ? '✓' : '·'}</span>
                {to !== null ? <Link to={to} className={done ? 'text-slate-700' : 'font-medium text-brand-600 hover:underline'}>{label}</Link> : <span className={done ? 'text-slate-700' : 'text-slate-500'}>{label}</span>}
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <ErrorBox message={stats.error} onRetry={stats.reload} />
      {stats.loading && !s ? <PageLoader label="Loading stats..." /> : s && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Total registrations" value={s.total} />
            <StatCard label="Seats remaining" value={s.remaining} hint={`of ${s.capacity} capacity`} />
            <StatCard label="When" value={fmtShortDate(event.event_date)} hint={`${fmtDate(event.event_date)} · ${fmtTime(event.start_time)} to ${fmtTime(event.end_time)}`} />
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="p-5">
              <h2 className="font-semibold">Registrations by ticket</h2>
              <div className="mt-4 space-y-4">
                {s.perTicket.map((t) => (
                  <div key={t.id}>
                    <div className="flex justify-between text-sm"><span className="font-medium">{t.name}</span><span className="text-slate-500">{t.sold} / {t.quantity} · {t.remaining} left</span></div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand-500" style={{ width: `${t.quantity ? Math.min(100, (t.sold / t.quantity) * 100) : 0}%` }} /></div>
                  </div>
                ))}
                {s.perTicket.length === 0 && <p className="text-sm text-slate-500">No ticket categories yet.</p>}
              </div>
            </Card>
            <Card className="p-5">
              <h2 className="font-semibold">Registrations over time</h2>
              <div className="mt-4"><RegistrationsChart data={s.overTime} /></div>
            </Card>
          </div>
        </>
      )}
      <p className="text-xs text-slate-400">Created {fmtDateTime(event.created_at)} {event.registration_closed && <Badge color="yellow">Registrations closed</Badge>}</p>

      <ConfirmDialog
        open={confirm === 'cancel'}
        title="Cancel this event?"
        message="The public page will show that the event is cancelled and registrations will stop. Existing registrations are kept."
        confirmLabel="Cancel event"
        danger
        loading={busy === 'cancel'}
        onConfirm={() => act('cancel', 'Event cancelled')}
        onClose={() => setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm === 'delete'}
        title="Delete this event permanently?"
        message="This removes the event, its landing page and all registrations. This cannot be undone."
        confirmLabel="Delete event"
        danger
        loading={busy === 'delete'}
        onConfirm={remove}
        onClose={() => setConfirm(null)}
      />
    </div>
  );
}
