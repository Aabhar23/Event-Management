import { useState } from 'react';
import { api } from '../../api.js';
import { Button, Card, ErrorBox, Input, useToast } from '../../components/ui.jsx';
import { fromLocalInput, toLocalInput } from '../../lib/format.js';
import { useEvent } from './EventLayout.jsx';

const init = (bundle) => ({
  max: bundle.event.max_registrations ?? '',
  start: toLocalInput(bundle.event.reg_start),
  end: toLocalInput(bundle.event.reg_end),
  tickets: bundle.tickets.map((t) => ({ id: t.id, name: t.name, description: t.description, quantity: t.quantity, sold: t.sold })),
});

export default function Tickets() {
  const { bundle, setBundle } = useEvent();
  const toast = useToast();
  const [form, setForm] = useState(() => init(bundle));
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const setTicket = (i, patch) => setForm((f) => ({ ...f, tickets: f.tickets.map((t, idx) => (idx === i ? { ...t, ...patch } : t)) }));
  const totalQty = form.tickets.reduce((n, t) => n + (Number(t.quantity) || 0), 0);
  const maxNum = form.max === '' ? null : Number(form.max);

  function validate() {
    const e = {};
    form.tickets.forEach((t, i) => {
      if (!t.name.trim()) e[`n${i}`] = 'Name is required';
      const q = Number(t.quantity);
      if (t.quantity === '' || !Number.isInteger(q) || q < 0) e[`q${i}`] = 'Enter a whole number';
      else if (q < t.sold) e[`q${i}`] = `At least ${t.sold} (already registered)`;
    });
    const names = form.tickets.map((t) => t.name.trim().toLowerCase());
    names.forEach((n, i) => { if (n && names.indexOf(n) !== i) e[`n${i}`] = 'Duplicate name'; });
    if (form.max !== '' && (!Number.isInteger(maxNum) || maxNum < 1)) e.max = 'Enter a whole number (1 or more)';
    if (form.start && form.end && new Date(form.end) <= new Date(form.start)) e.end = 'End must be after the start';
    return e;
  }

  async function save() {
    const errs = validate();
    setErrors(errs);
    if (Object.keys(errs).length) return setError('Please fix the highlighted fields.');
    setBusy(true);
    setError('');
    try {
      const next = await api.put(`/api/events/${bundle.event.id}/tickets`, {
        max_registrations: maxNum,
        reg_start: fromLocalInput(form.start),
        reg_end: fromLocalInput(form.end),
        tickets: form.tickets.map((t) => ({ ...(t.id ? { id: t.id } : {}), name: t.name.trim(), description: t.description.trim(), quantity: Number(t.quantity) })),
      });
      setBundle(next);
      setForm(init(next));
      toast.success('Tickets saved');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <ErrorBox message={error} />

      <Card className="p-5 sm:p-6">
        <h2 className="font-semibold">Ticket categories</h2>
        <p className="mb-4 text-sm text-slate-500">All registrations are free. Categories control who registers and how many seats each gets.</p>
        <div className="space-y-4">
          {form.tickets.map((t, i) => (
            <div key={t.id || i} className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div className="grid gap-3 sm:grid-cols-[1fr_8rem]">
                <Input label="Name" value={t.name} error={errors[`n${i}`]} onChange={(e) => setTicket(i, { name: e.target.value })} placeholder="e.g. Student Pass" />
                <Input label="Seats" type="number" min="0" value={t.quantity} error={errors[`q${i}`]} onChange={(e) => setTicket(i, { quantity: e.target.value })} />
              </div>
              <Input className="mt-3" label="Description" value={t.description} onChange={(e) => setTicket(i, { description: e.target.value })} placeholder="Who is this for? (optional)" />
              <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                <span>{t.sold ? `${t.sold} registered` : 'No registrations yet'}</span>
                <button type="button" disabled={t.sold > 0} title={t.sold > 0 ? 'Cannot remove a category with registrations' : ''} onClick={() => setForm((f) => ({ ...f, tickets: f.tickets.filter((_, idx) => idx !== i) }))} className="font-medium text-red-600 hover:underline disabled:cursor-not-allowed disabled:opacity-40 disabled:no-underline">Remove</button>
              </div>
            </div>
          ))}
          {form.tickets.length === 0 && <p className="rounded-lg border border-dashed border-slate-300 p-5 text-center text-sm text-slate-500">Add at least one ticket category to publish.</p>}
          <Button variant="secondary" size="sm" disabled={form.tickets.length >= 10} onClick={() => setForm((f) => ({ ...f, tickets: [...f.tickets, { name: '', description: '', quantity: 50, sold: 0 }] }))}>+ Add category</Button>
        </div>
      </Card>

      <Card className="p-5 sm:p-6">
        <h2 className="font-semibold">Limits & registration window</h2>
        <div className="mt-4 space-y-4">
          <Input label="Maximum registrations for the whole event" type="number" min="1" value={form.max} error={errors.max} onChange={(e) => setForm({ ...form, max: e.target.value })} placeholder="No overall limit" hint={maxNum && totalQty > maxNum ? `Category seats total ${totalQty}, so the overall limit of ${maxNum} will apply first.` : `Category seats total ${totalQty}. Leave blank to rely on category seats only.`} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Registration opens" type="datetime-local" value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} hint="Leave blank to open immediately." />
            <Input label="Registration closes" type="datetime-local" value={form.end} error={errors.end} onChange={(e) => setForm({ ...form, end: e.target.value })} hint="Registrations stop automatically after this time." />
          </div>
        </div>
      </Card>

      <div className="sticky bottom-0 -mx-4 flex justify-end border-t border-slate-200 bg-white/90 px-4 py-3 backdrop-blur">
        <Button onClick={save} loading={busy}>Save tickets</Button>
      </div>
    </div>
  );
}
