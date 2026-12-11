export const fmtDate = (d) => (d ? new Date(`${String(d).slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '');
export const fmtShortDate = (d) => (d ? new Date(`${String(d).slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : '');
export const fmtTime =(t) => (t ? t.slice(0, 5) : '');
export const fmtDateTime = (iso) => (iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');

/** ISO timestamp -> value for <input type="datetime-local"> (local time). */
export function toLocalInput(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
export const fromLocalInput = (v) => (v ? new Date(v).toISOString() : null);

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const PHONE_RE = /^\+?[0-9\s\-()]{7,15}$/;

export const publicUrl = (slug) => `${window.location.origin}/event/${slug}`;

export const REASON_TEXT = {
  cancelled: 'This event has been cancelled.',
  not_published: 'Registrations are not open yet.',
  closed: 'Registrations are closed.',
  not_started: 'Registrations have not started yet.',
  ended: 'The registration period has ended.',
  sold_out: 'Sold out. No seats remaining.',
};

export const newKey = () => `f_${Math.random().toString(36).slice(2, 10)}`;
