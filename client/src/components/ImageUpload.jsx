import { useRef, useState } from 'react';
import { api } from '../api.js';
import { Button, cx } from './ui.jsx';

const OK = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

/** Upload an image to the server and report its URL via onChange. */
export default function ImageUpload({ label, value, onChange, shape = 'wide', hint, endpoint = '/api/uploads', accept = OK.join(','), allowPdf }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function pick(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const allowed = allowPdf ? [...OK, 'application/pdf'] : OK;
    if (!allowed.includes(file.type)) return setError(allowPdf ? 'Use PNG, JPG, WEBP, GIF or PDF.' : 'Use a PNG, JPG, WEBP or GIF image.');
    if (file.size > 5 * 1024 * 1024) return setError('File is too large (max 5 MB).');
    setError('');
    setBusy(true);
    try {
      onChange(await api.upload(file, endpoint));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const isPdf = value?.endsWith('.pdf');
  const box = shape === 'square' ? 'h-24 w-24' : shape === 'wide' ? 'h-32 w-full max-w-sm' : 'h-20 w-32';
  return (
    <div>
      {label && <p className="mb-1.5 text-sm font-medium text-slate-700">{label}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <div className={cx(box, 'flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-dashed border-slate-300 bg-slate-50 text-xs text-slate-400')}>
          {value && !isPdf ? <img src={value} alt="" className="h-full w-full object-cover" /> : value ? 'PDF uploaded' : 'No file'}
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" loading={busy} onClick={() => input.current?.click()}>
            {value ? 'Replace' : 'Upload'}
          </Button>
          {value && (
            <Button variant="ghost" size="sm" onClick={() => onChange('')}>
              Remove
            </Button>
          )}
        </div>
        <input ref={input} type="file" accept={allowPdf ? `${accept},application/pdf` : accept} className="hidden" onChange={pick} />
      </div>
      {hint && !error && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
      {error && <p className="mt-1 text-xs text-red-600" role="alert">{error}</p>}
    </div>
  );
}
