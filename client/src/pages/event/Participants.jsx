import { useState } from 'react';
import { Badge, Button, Card, EmptyState, ErrorBox, Input, Modal, PageLoader, Select } from '../../components/ui.jsx';
import { fmtDateTime } from '../../lib/format.js';
import { useDebounced, useFetch } from '../../lib/hooks.js';
import { useEvent } from './EventLayout.jsx';

const isUpload = (v) => typeof v === 'string' && v.startsWith('/uploads/');
const show = (v) => (Array.isArray(v) ? v.join(', ') : String(v));

function Detail({ eventId, rid, onClose }) {
  const { data, error } = useFetch(rid ? `/api/events/${eventId}/registrations/${rid}` : null);
  const r = data?.registration;
  return (
    <Modal open={!!rid} onClose={onClose} title={r ? r.name : 'Participant'} footer={<Button variant="secondary" onClick={onClose}>Close</Button>}>
      {error && <ErrorBox message={error} />}
      {!r && !error && <PageLoader />}
      {r && (
        <dl className="divide-y divide-slate-100">
          {[['Registration ID', r.reg_code], ['Ticket', r.ticket_name], ['Registered', fmtDateTime(r.created_at)]].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 py-2"><dt className="text-slate-500">{k}</dt><dd className="text-right font-medium text-slate-900">{v}</dd></div>
          ))}
          {Object.entries(r.answers).map(([k, a]) => (
            <div key={k} className="flex justify-between gap-4 py-2">
              <dt className="text-slate-500">{a.label}</dt>
              <dd className="break-all text-right font-medium text-slate-900">{isUpload(a.value) ? <a href={a.value} target="_blank" rel="noreferrer" className="text-brand-600 underline">View file</a> : show(a.value)}</dd>
            </div>
          ))}
        </dl>
      )}
    </Modal>
  );
}

export default function Participants() {
  const { bundle } = useEvent();
  const eventId = bundle.event.id;
  const [search, setSearch] = useState('');
  const [ticket, setTicket] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const q = useDebounced(search);

  // Any filter change returns to the first page.
  const onFilter = (setter) => (e) => {
    setter(e.target.value);
    setPage(1);
  };
  const clearFilters = () => {
    setSearch('');
    setTicket('');
    setFrom('');
    setTo('');
    setPage(1);
  };

  const params = new URLSearchParams();
  if (q.trim()) params.set('search', q.trim());
  if (ticket) params.set('ticket', ticket);
  if (from) params.set('from', from);
  if (to) params.set('to', to);
  const filterQs = params.toString();
  const url = `/api/events/${eventId}/registrations?${filterQs}${filterQs ? '&' : ''}page=${page}&limit=20`;
  const { data, error, loading, reload } = useFetch(url);

  async function exportCsv() {
    setExporting(true);
    setExportError('');
    try {
      const res = await fetch(`/api/events/${eventId}/registrations/export.csv?${filterQs}`, { credentials: 'same-origin' });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || 'Export failed');
      const blob = await res.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${bundle.event.slug}-participants.csv`;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (err) {
      setExportError(err.message);
    } finally {
      setExporting(false);
    }
  }

  const filtered = !!(q.trim() || ticket || from || to);
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Participants {data && <span className="text-sm font-normal text-slate-500">({data.total}{filtered ? ' matching' : ''})</span>}</h2>
        <Button variant="secondary" onClick={exportCsv} loading={exporting} disabled={!data || data.total === 0}>Export CSV</Button>
      </div>
      <ErrorBox message={exportError} />

      <Card className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <Input label="Search" placeholder="Name, email or phone" value={search} onChange={onFilter(setSearch)} />
        <Select label="Ticket category" value={ticket} onChange={onFilter(setTicket)}>
          <option value="">All categories</option>
          {bundle.tickets.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </Select>
        <Input label="Registered from" type="date" value={from} max={to || undefined} onChange={onFilter(setFrom)} />
        <Input label="Registered to" type="date" value={to} min={from || undefined} onChange={onFilter(setTo)} />
      </Card>

      {loading && !data ? <PageLoader /> : error && !data ? <ErrorBox message={error} onRetry={reload} /> : data.total === 0 ? (
        filtered ? (
          <EmptyState icon="🔍" title="No participants match" description="Try changing or clearing your filters." action={<Button variant="secondary" onClick={clearFilters}>Clear filters</Button>} />
        ) : (
          <EmptyState icon="🙋" title="No registrations yet" description="Share your public link to start collecting registrations." />
        )
      ) : (
        <Card className={`overflow-hidden ${loading ? 'opacity-60' : ''}`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Email</th><th className="hidden px-4 py-3 md:table-cell">Phone</th><th className="px-4 py-3">Ticket</th><th className="hidden px-4 py-3 lg:table-cell">Registered</th><th className="px-4 py-3" /></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-900">{r.name}<div className="font-mono text-xs font-normal text-slate-400">{r.reg_code}</div></td>
                    <td className="px-4 py-3 text-slate-600">{r.email}</td>
                    <td className="hidden px-4 py-3 text-slate-600 md:table-cell">{r.phone || '-'}</td>
                    <td className="px-4 py-3"><Badge color="blue">{r.ticket_name}</Badge></td>
                    <td className="hidden whitespace-nowrap px-4 py-3 text-slate-500 lg:table-cell">{fmtDateTime(r.created_at)}</td>
                    <td className="px-4 py-3 text-right"><Button variant="ghost" size="sm" onClick={() => setSelected(r.id)}>Details</Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-sm">
              <span className="text-slate-500">Page {page} of {totalPages}</span>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
                <Button variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Next</Button>
              </div>
            </div>
          )}
        </Card>
      )}
      <Detail eventId={eventId} rid={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
