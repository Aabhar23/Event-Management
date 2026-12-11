import { Link, NavLink, Outlet, useOutletContext, useParams } from 'react-router-dom';
import { Button, cx, ErrorBox, PageLoader, StatusBadge } from '../../components/ui.jsx';
import { useDocumentTitle, useFetch } from '../../lib/hooks.js';

const TABS = [
  ['', 'Overview'],
  ['page', 'Landing page'],
  ['form', 'Registration form'],
  ['tickets', 'Tickets'],
  ['participants', 'Participants'],
  ['settings', 'Details'],
];

/** Child routes read the loaded event via this hook. */
export const useEvent = () => useOutletContext();

export default function EventLayout() {
  const { id } = useParams();
  const { data, error, loading, reload, setData, status } = useFetch(`/api/events/${id}`);
  useDocumentTitle(data?.event.name);

  if (loading && !data) return <PageLoader />;
  if (error && !data) {
    return (
      <div className="space-y-4">
        <ErrorBox message={status === 404 ? 'This event does not exist or you do not have access to it.' : error} onRetry={status === 404 ? undefined : reload} />
        <Link to="/app/events" className="text-sm font-medium text-brand-600 hover:underline">&larr; Back to events</Link>
      </div>
    );
  }

  const { event } = data;
  const canView = event.status === 'published' || event.status === 'cancelled';

  return (
    <div className="space-y-5">
      <div>
        <Link to="/app/events" className="text-sm text-slate-500 hover:text-slate-700">&larr; All events</Link>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="flex flex-wrap items-center gap-3 text-2xl font-bold">
              <span className="break-words">{event.name}</span>
              <StatusBadge status={event.status} takenDown={event.taken_down} />
            </h1>
            <p className="mt-1 text-sm text-slate-500">/event/{event.slug}</p>
          </div>
          {canView && !event.taken_down && (
            <a href={`/event/${event.slug}`} target="_blank" rel="noreferrer"><Button variant="secondary" size="sm">View public page ↗</Button></a>
          )}
        </div>
        {event.taken_down && (
          <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            This event was taken down by the platform admin{event.taken_down_reason ? `: ${event.taken_down_reason}` : '.'}
          </div>
        )}
      </div>

      <nav className="-mx-4 overflow-x-auto border-b border-slate-200 px-4" aria-label="Event sections">
        <div className="flex min-w-max gap-1">
          {TABS.map(([to, label]) => (
            <NavLink key={to} to={to} end={to === ''} className={({ isActive }) => cx('border-b-2 px-3 py-2.5 text-sm font-medium', isActive ? 'border-brand-600 text-brand-700' : 'border-transparent text-slate-500 hover:text-slate-700')}>
              {label}
            </NavLink>
          ))}
        </div>
      </nav>

      <Outlet context={{ bundle: data, reload, setBundle: setData }} />
    </div>
  );
}
