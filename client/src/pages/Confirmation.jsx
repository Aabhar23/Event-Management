import { Link, useParams } from 'react-router-dom';
import { Button, Card, ErrorBox, PageLoader } from '../components/ui.jsx';
import { fmtDate, fmtDateTime, fmtTime } from '../lib/format.js';
import { useDocumentTitle, useFetch } from '../lib/hooks.js';

const Row = ({ label, children }) => (
  <div className="flex justify-between gap-4 py-2.5 text-sm">
    <dt className="text-slate-500">{label}</dt>
    <dd className="text-right font-medium text-slate-900">{children}</dd>
  </div>
);

export default function Confirmation() {
  const { code } = useParams();
  const { data, error, loading, status, reload } = useFetch(`/api/public/registrations/${encodeURIComponent(code)}`);
  useDocumentTitle('Registration confirmed');

  if (loading && !data) return <PageLoader />;
  if (!data) {
    return (
      <div className="mx-auto max-w-md space-y-4 p-6 pt-20 text-center">
        <ErrorBox message={status === 404 ? 'We could not find that registration. Check the link in your confirmation email.' : error} onRetry={status === 404 ? undefined : reload} />
        <Link to="/" className="text-sm font-medium text-brand-600 hover:underline">Go to homepage</Link>
      </div>
    );
  }

  const { registration: r, qr } = data;
  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10">
      <div className="mx-auto max-w-md">
        <div className="no-print mb-6 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-2xl text-emerald-600">✓</div>
          <h1 className="mt-4 text-2xl font-bold">You are registered!</h1>
          <p className="mt-1 text-sm text-slate-600">A confirmation email with your ticket is on its way to <b>{r.email}</b>.</p>
        </div>

        <Card className="overflow-hidden">
          {r.banner_url ? <img src={r.banner_url} alt="" className="h-32 w-full object-cover" /> : <div className="h-20 bg-gradient-to-br from-brand-500 to-brand-700" />}
          <div className="p-5">
            <h2 className="text-lg font-bold">{r.event_name}</h2>
            <p className="text-sm text-slate-500">Organised by {r.organizer_name}</p>
            <dl className="mt-3 divide-y divide-slate-100">
              <Row label="Attendee">{r.name}</Row>
              <Row label="Ticket">{r.ticket_name}</Row>
              <Row label="Date">{fmtDate(r.event_date)}</Row>
              <Row label="Time">{fmtTime(r.start_time)} to {fmtTime(r.end_time)}</Row>
              <Row label={r.mode === 'online' ? 'Link / platform' : 'Venue'}>{r.venue}</Row>
              <Row label="Registered">{fmtDateTime(r.created_at)}</Row>
            </dl>
            <div className="mt-4 flex flex-col items-center rounded-xl border border-dashed border-slate-300 p-4">
              <img src={qr} alt={`QR code for ${r.reg_code}`} className="h-44 w-44" />
              <p className="mt-2 text-xs uppercase tracking-wider text-slate-500">Registration ID</p>
              <p className="font-mono text-xl font-bold tracking-wider">{r.reg_code}</p>
            </div>
          </div>
        </Card>

        <div className="no-print mt-5 flex flex-wrap justify-center gap-2">
          <Button onClick={() => window.print()}>Download / print ticket</Button>
          <a href={qr} download={`ticket-${r.reg_code}.png`}><Button variant="secondary">Save QR code</Button></a>
          {r.status !== 'draft' && <Link to={`/event/${r.slug}`}><Button variant="ghost">Back to event</Button></Link>}
        </div>
      </div>
    </div>
  );
}
