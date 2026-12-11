import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { REASON_TEXT } from '../lib/format.js';
import { validateAnswers } from '../lib/validate.js';
import ImageUpload from './ImageUpload.jsx';
import { cx, Spinner } from './ui.jsx';

const inputCls = (err) =>
  cx('block w-full rounded-lg border bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 disabled:bg-slate-100', err ? 'border-red-400' : 'border-slate-300');

function FieldInput({ f, value, error, onChange }) {
  const id = `f-${f.key}`;
  const common = { id, 'aria-invalid': !!error, className: inputCls(error) };
  switch (f.type) {
    case 'textarea':
      return <textarea rows={4} {...common} value={value ?? ''} onChange={(e) => onChange(e.target.value)} />;
    case 'dropdown':
      return (
        <select {...common} value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
          <option value="">Select...</option>
          {f.options.map((o) => <option key={o}>{o}</option>)}
        </select>
      );
    case 'radio':
      return (
        <div className="space-y-2" role="radiogroup" aria-labelledby={`${id}-label`}>
          {f.options.map((o) => (
            <label key={o} className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
              <input type="radio" name={f.key} checked={value === o} onChange={() => onChange(o)} className="h-4 w-4" style={{ accentColor: 'var(--lp-primary)' }} /> {o}
            </label>
          ))}
        </div>
      );
    case 'checkbox':
      return (
        <div className="space-y-2">
          {f.options.map((o) => {
            const arr = Array.isArray(value) ? value : [];
            return (
              <label key={o} className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" checked={arr.includes(o)} onChange={(e) => onChange(e.target.checked ? [...arr, o] : arr.filter((x) => x !== o))} className="h-4 w-4 rounded" style={{ accentColor: 'var(--lp-primary)' }} /> {o}
              </label>
            );
          })}
        </div>
      );
    case 'file':
      return <ImageUpload value={value} onChange={onChange} endpoint="/api/public/upload" allowPdf shape="small" hint="PNG, JPG, WEBP, GIF or PDF, up to 5 MB." />;
    default: {
      const type = { email: 'email', phone: 'tel', number: 'number', date: 'date' }[f.type] || 'text';
      return <input type={type} {...common} value={value ?? ''} onChange={(e) => onChange(e.target.value)} step={f.type === 'number' ? 'any' : undefined} autoComplete={f.system_key === 'email' ? 'email' : f.system_key === 'name' ? 'name' : f.system_key === 'phone' ? 'tel' : 'off'} />;
    }
  }
}

/**
 * The public registration form. In preview mode everything renders but submitting is disabled.
 * `onRefresh` re-fetches the event (e.g. after "sold out" so seat counts update).
 */
export default function RegistrationForm({ bundle, preview, onRefresh }) {
  const { event, fields, tickets, registration } = bundle;
  const navigate = useNavigate();
  const [ticketId, setTicketId] = useState('');
  const [values, setValues] = useState({});
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!registration.open && !preview) {
    return (
      <div className="rounded-xl bg-white p-6 text-center text-slate-900" role="status">
        <p className="text-3xl" aria-hidden="true">{registration.reason === 'sold_out' ? '🎟️' : '🔒'}</p>
        <p className="mt-2 font-semibold">Registrations unavailable</p>
        <p className="mt-1 text-sm text-slate-600">{REASON_TEXT[registration.reason] || 'Registrations are closed.'}</p>
      </div>
    );
  }

  const setVal = (key, v) => {
    setValues((s) => ({ ...s, [key]: v }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  async function submit(e) {
    e.preventDefault();
    if (preview) return;
    const errs = validateAnswers(fields, values);
    if (!ticketId) errs.ticketId = 'Choose a ticket category';
    setErrors(errs);
    setFormError('');
    if (Object.keys(errs).length) return setFormError('Please fix the highlighted fields.');

    setBusy(true);
    try {
      const { registration: reg } = await api.post(`/api/public/events/${event.slug}/register`, { ticketId, answers: values });
      navigate(`/registration/${reg.reg_code}`);
    } catch (err) {
      setFormError(err.message);
      setErrors(err.details || {});
      if (err.status === 409) onRefresh?.();
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="rounded-xl bg-white p-5 text-slate-900 shadow-lg sm:p-6" aria-label="Registration form">
      <h3 className="text-lg font-bold">Register for this event</h3>
      <p className="mb-4 text-sm text-slate-500">
        Free registration. {registration.remaining} seat{registration.remaining === 1 ? '' : 's'} left.
        {preview && !registration.open && <span className="ml-1 font-medium text-amber-600">(Preview: currently {registration.reason === 'not_published' ? 'not published' : REASON_TEXT[registration.reason]?.toLowerCase()})</span>}
      </p>

      <fieldset disabled={preview} className="space-y-4">
        <div>
          <p className="mb-1.5 text-sm font-medium text-slate-700">Ticket category <span className="text-red-500">*</span></p>
          <div className="space-y-2" role="radiogroup" aria-label="Ticket category">
            {tickets.map((t) => {
              const soldOut = t.remaining <= 0;
              const selected = ticketId === t.id;
              return (
                <label key={t.id} className={cx('flex items-center gap-3 rounded-lg border p-3 text-sm', soldOut ? 'cursor-not-allowed bg-slate-50 opacity-60' : 'cursor-pointer hover:bg-slate-50', selected ? 'border-2' : 'border-slate-300')} style={selected ? { borderColor: 'var(--lp-primary)' } : undefined}>
                  <input type="radio" name="ticket" disabled={soldOut} checked={selected} onChange={() => { setTicketId(t.id); setErrors((x) => ({ ...x, ticketId: undefined })); }} style={{ accentColor: 'var(--lp-primary)' }} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{t.name}</span>
                    {t.description && <span className="block text-xs text-slate-500">{t.description}</span>}
                  </span>
                  <span className={cx('shrink-0 text-xs font-medium', soldOut ? 'text-red-600' : t.remaining <= 10 ? 'text-amber-600' : 'text-slate-500')}>{soldOut ? 'Sold out' : `${t.remaining} left`}</span>
                </label>
              );
            })}
          </div>
          {errors.ticketId && <p className="mt-1 text-xs text-red-600" role="alert">{errors.ticketId}</p>}
        </div>

        {fields.map((f) => (
          <div key={f.key}>
            <label htmlFor={`f-${f.key}`} id={`f-${f.key}-label`} className="mb-1.5 block text-sm font-medium text-slate-700">
              {f.label} {f.required && <span className="text-red-500">*</span>}
            </label>
            <FieldInput f={f} value={values[f.key]} error={errors[f.key]} onChange={(v) => setVal(f.key, v)} />
            {errors[f.key] && <p className="mt-1 text-xs text-red-600" role="alert">{errors[f.key]}</p>}
          </div>
        ))}
      </fieldset>

      {formError && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{formError}</p>}
      <button type="submit" disabled={busy || preview} className="lp-btn mt-5 flex w-full items-center justify-center gap-2 rounded-lg px-4 py-3 font-semibold transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60">
        {busy && <Spinner className="h-4 w-4" />}
        {preview ? 'Submit disabled in preview' : busy ? 'Registering...' : 'Complete registration'}
      </button>
    </form>
  );
}
