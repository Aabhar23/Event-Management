import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, Card, cx, EmptyState, ErrorBox, Input, PageLoader, StatusBadge } from '../components/ui.jsx';
import { fmtDate, fmtTime } from '../lib/format.js';
import { useDocumentTitle, useFetch } from '../lib/hooks.js';

const FILTERS = [['all', 'All'], ['published', 'Published'], ['draft', 'Draft'], ['unpublished', 'Unpublished'], ['cancelled', 'Cancelled']];

export default function EventsList() {
  useDocumentTitle('Events');
  const navigate = useNavigate();
  const { data, error, loading, reload } = useFetch('/api/events');
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');

  const events = useMemo(() => {
    const list = data?.events || [];
    const needle = q.trim().toLowerCase();
    return list.filter((e) => (filter === 'all' || e.status === filter) && (!needle || e.name.toLowerCase().includes(needle)));
  }, [data, filter, q]);

  if (loading && !data) return <PageLoader />;
  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Your events</h1>
        <Button onClick={() => navigate('/app/events/new')}>+ New event</Button>
      </div>

      {data.events.length === 0 ? (
        <EmptyState icon="🎟️" title="No events yet" description="Create your first event to get a shareable registration page." action={<Button onClick={() => navigate('/app/events/new')}>Create event</Button>} />
      ) : (
        <>
          <div className="flex flex-wrap items-end gap-3">
            <div className="w-full sm:w-64"><Input placeholder="Search events..." value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search events" /></div>
            <div className="flex flex-wrap gap-1.5">
              {FILTERS.map(([v, label]) => (
                <button key={v} onClick={() => setFilter(v)} className={cx('rounded-full px-3 py-1.5 text-sm font-medium', filter === v ? 'bg-brand-600 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50')}>{label}</button>
              ))}
            </div>
          </div>
          {events.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">No events match your filters.</p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {events.map((e) => (
                <Link key={e.id} to={`/app/events/${e.id}`} className="group">
                  <Card className="h-full overflow-hidden transition group-hover:shadow-md">
                    <div className="h-28 bg-gradient-to-br from-brand-500 to-brand-700">
                      {e.banner_url && <img src={e.banner_url} alt="" loading="lazy" className="h-full w-full object-cover" />}
                    </div>
                    <div className="space-y-2 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="line-clamp-2 font-semibold text-slate-900">{e.name}</h2>
                        <StatusBadge status={e.status} takenDown={e.taken_down} />
                      </div>
                      <p className="text-sm text-slate-500">{fmtDate(e.event_date)} · {fmtTime(e.start_time)}</p>
                      <p className="truncate text-sm text-slate-500">{e.mode === 'online' ? '🌐 Online' : `📍 ${e.venue}`}</p>
                      <p className="text-sm font-medium text-slate-700">{e.registrations} registration{e.registrations === 1 ? '' : 's'}</p>
                    </div>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
