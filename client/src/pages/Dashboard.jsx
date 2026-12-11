import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { Badge, Button, Card, EmptyState, ErrorBox, PageLoader, StatCard, StatusBadge } from '../components/ui.jsx';
import { fmtDate, fmtDateTime } from '../lib/format.js';
import { useDocumentTitle, useFetch } from '../lib/hooks.js';

function EventRow({ ev }) {
  return (
    <Link to={`/app/events/${ev.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50">
      <div className="min-w-0">
        <p className="truncate font-medium text-slate-900">{ev.name}</p>
        <p className="text-xs text-slate-500">{fmtDate(ev.event_date)}</p>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <span className="text-xs text-slate-500">{ev.registrations} reg.</span>
        <StatusBadge status={ev.status} takenDown={ev.taken_down} />
      </div>
    </Link>
  );
}

function Panel({ title, action, children }) {
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
        <h2 className="font-semibold text-slate-900">{title}</h2>
        {action}
      </div>
      {children}
    </Card>
  );
}

export default function Dashboard() {
  useDocumentTitle('Dashboard');
  const { org } = useAuth();
  const navigate = useNavigate();
  const { data, error, loading, reload } = useFetch('/api/dashboard');

  if (loading && !data) return <PageLoader />;
  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  const { totals, upcoming, past, recent } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Hello, {org.name} 👋</h1>
          <p className="text-sm text-slate-500">Here is what is happening with your events.</p>
        </div>
        <Button onClick={() => navigate('/app/events/new')}>+ Create new event</Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Total events" value={totals.total_events} />
        <StatCard label="Active events" value={totals.active_events} hint="Published and upcoming" />
        <StatCard label="Total registrations" value={totals.total_registrations} />
      </div>

      {totals.total_events === 0 ? (
        <EmptyState icon="🎪" title="Create your first event" description="Set up an event, design its page and start collecting registrations." action={<Button onClick={() => navigate('/app/events/new')}>Create event</Button>} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <Panel title="Upcoming events" action={<Link to="/app/events" className="text-sm font-medium text-brand-600 hover:underline">View all</Link>}>
            {upcoming.length ? <div className="divide-y divide-slate-100">{upcoming.map((e) => <EventRow key={e.id} ev={e} />)}</div> : <p className="p-6 text-center text-sm text-slate-500">No upcoming events.</p>}
          </Panel>
          <Panel title="Past events">
            {past.length ? <div className="divide-y divide-slate-100">{past.map((e) => <EventRow key={e.id} ev={e} />)}</div> : <p className="p-6 text-center text-sm text-slate-500">No past events yet.</p>}
          </Panel>
          <div className="lg:col-span-2">
            <Panel title="Recent registrations">
              {recent.length ? (
                <div className="divide-y divide-slate-100">
                  {recent.map((r) => (
                    <Link key={r.id} to={`/app/events/${r.event_id}/participants`} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 hover:bg-slate-50">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-900">{r.name}</p>
                        <p className="truncate text-xs text-slate-500">{r.email} · {r.event_name}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <Badge color="blue">{r.ticket_name}</Badge>
                        <span className="text-xs text-slate-400">{fmtDateTime(r.created_at)}</span>
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="p-6 text-center text-sm text-slate-500">No registrations yet. Publish an event and share its link.</p>
              )}
            </Panel>
          </div>
        </div>
      )}
    </div>
  );
}
