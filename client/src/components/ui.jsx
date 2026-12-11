import { createContext, useCallback, useContext, useEffect, useId, useState } from 'react';

export const cx = (...a) => a.filter(Boolean).join(' ');

// ---------- Buttons ----------
const VARIANTS = {
  primary: 'bg-brand-600 text-white hover:bg-brand-700 focus-visible:outline-brand-600',
  secondary: 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50 focus-visible:outline-slate-400',
  danger: 'bg-red-600 text-white hover:bg-red-700 focus-visible:outline-red-600',
  ghost: 'text-slate-600 hover:bg-slate-100 focus-visible:outline-slate-400',
};
export function Button({ variant = 'primary', size = 'md', loading, className, children, disabled, type = 'button', ...rest }) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60',
        size === 'sm' ? 'px-3 py-1.5 text-sm' : 'px-4 py-2.5 text-sm',
        VARIANTS[variant],
        className,
      )}
      {...rest}
    >
      {loading && <Spinner className="h-4 w-4" />}
      {children}
    </button>
  );
}

export function Spinner({ className = 'h-5 w-5' }) {
  return (
    <svg className={cx('animate-spin', className)} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" className="opacity-25" />
      <path d="M4 12a8 8 0 018-8" stroke="currentColor" strokeWidth="4" strokeLinecap="round" className="opacity-75" />
    </svg>
  );
}

export const PageLoader = ({ label = 'Loading...' }) => (
  <div className="flex min-h-[40vh] items-center justify-center gap-3 text-slate-500" role="status">
    <Spinner /> <span>{label}</span>
  </div>
);

// ---------- Form controls ----------
const control =
  'block w-full rounded-lg border bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 disabled:bg-slate-100';
const controlState = (error) => (error ? 'border-red-400 focus:ring-red-200' : 'border-slate-300 focus:border-brand-500 focus:ring-brand-100');

export function Field({ label, error, hint, required, children, htmlFor, className }) {
  return (
    <div className={className}>
      {label && (
        <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-slate-700">
          {label} {required && <span className="text-red-500">*</span>}
        </label>
      )}
      {children}
      {hint && !error && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
      {error && (
        <p className="mt-1 text-xs text-red-600" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function Input({ label, error, hint, required, className, ...rest }) {
  const id = useId();
  return (
    <Field label={label} error={error} hint={hint} required={required} htmlFor={id} className={className}>
      <input id={id} className={cx(control, controlState(error))} aria-invalid={!!error} {...rest} />
    </Field>
  );
}

export function Textarea({ label, error, hint, required, className, rows = 4, ...rest }) {
  const id = useId();
  return (
    <Field label={label} error={error} hint={hint} required={required} htmlFor={id} className={className}>
      <textarea id={id} rows={rows} className={cx(control, controlState(error))} aria-invalid={!!error} {...rest} />
    </Field>
  );
}

export function Select({ label, error, hint, required, className, children, ...rest }) {
  const id = useId();
  return (
    <Field label={label} error={error} hint={hint} required={required} htmlFor={id} className={className}>
      <select id={id} className={cx(control, controlState(error))} aria-invalid={!!error} {...rest}>
        {children}
      </select>
    </Field>
  );
}

export const Toggle = ({ checked, onChange, label, disabled }) => (
  <label className={cx('inline-flex items-center gap-2 text-sm text-slate-700', disabled ? 'opacity-60' : 'cursor-pointer')}>
    <input type="checkbox" className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
    {label}
  </label>
);

// ---------- Display ----------
export const Card = ({ className, children, ...rest }) => (
  <div className={cx('rounded-xl border border-slate-200 bg-white shadow-sm', className)} {...rest}>
    {children}
  </div>
);

const BADGES = {
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  yellow: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  red: 'bg-red-50 text-red-700 ring-red-600/20',
  gray: 'bg-slate-100 text-slate-600 ring-slate-500/20',
  blue: 'bg-brand-50 text-brand-700 ring-brand-600/20',
};
export const Badge = ({ color = 'gray', children }) => (
  <span className={cx('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset', BADGES[color])}>{children}</span>
);

export const STATUS_BADGE = {
  draft: ['gray', 'Draft'],
  published: ['green', 'Published'],
  unpublished: ['yellow', 'Unpublished'],
  cancelled: ['red', 'Cancelled'],
};
export function StatusBadge({ status, takenDown }) {
  if (takenDown) return <Badge color="red">Taken down</Badge>;
  const [color, label] = STATUS_BADGE[status] || STATUS_BADGE.draft;
  return <Badge color={color}>{label}</Badge>;
}

export const EmptyState = ({ title, description, action, icon = '📭' }) => (
  <div className="flex flex-col items-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
    <div className="text-4xl" aria-hidden="true">{icon}</div>
    <h3 className="mt-3 text-base font-semibold text-slate-900">{title}</h3>
    {description && <p className="mt-1 max-w-sm text-sm text-slate-500">{description}</p>}
    {action && <div className="mt-5">{action}</div>}
  </div>
);

export const ErrorBox = ({ message, onRetry }) =>
  message ? (
    <div className="flex items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
      <span>{message}</span>
      {onRetry && (
        <button onClick={onRetry} className="shrink-0 font-medium underline">
          Retry
        </button>
      )}
    </div>
  ) : null;

export const StatCard = ({ label, value, hint }) => (
  <Card className="p-5">
    <p className="text-sm text-slate-500">{label}</p>
    <p className="mt-1 text-3xl font-bold tracking-tight text-slate-900">{value}</p>
    {hint && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
  </Card>
);

export function Avatar({ src, name, size = 'h-10 w-10' }) {
  return src ? (
    <img src={src} alt="" className={cx(size, 'rounded-full object-cover')} />
  ) : (
    <div className={cx(size, 'flex items-center justify-center rounded-full bg-brand-100 font-semibold text-brand-700')}>{(name || '?').charAt(0).toUpperCase()}</div>
  );
}

// ---------- Modal & confirm ----------
export function Modal({ open, onClose, title, children, footer }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-4 sm:items-center" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} className="max-h-[90vh] w-full max-w-lg overflow-auto rounded-xl bg-white p-6 shadow-xl" onMouseDown={(e) => e.stopPropagation()}>
        <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
        <div className="mt-3 text-sm text-slate-600">{children}</div>
        {footer && <div className="mt-6 flex justify-end gap-2">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmDialog({ open, title, message, confirmLabel = 'Confirm', danger, loading, onConfirm, onClose }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>Cancel</Button>
          <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} loading={loading}>{confirmLabel}</Button>
        </>
      }
    >
      {message}
    </Modal>
  );
}

// ---------- Toasts ----------
const ToastCtx = createContext(null);
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const push = useCallback((type, message) => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t, { id, type, message }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500);
  }, []);
  const api = { success: (m) => push('success', m), error: (m) => push('error', m) };
  return (
    <ToastCtx.Provider value={api}>
      {children}
      <div className="no-print pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={cx('pointer-events-auto rounded-lg px-4 py-3 text-sm font-medium text-white shadow-lg', t.type === 'error' ? 'bg-red-600' : 'bg-slate-900')}>
            {t.message}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
