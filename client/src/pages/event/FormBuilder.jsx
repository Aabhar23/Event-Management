import { useEffect, useMemo, useState } from 'react';
import { api } from '../../api.js';
import RegistrationForm from '../../components/RegistrationForm.jsx';
import { Button, Card, cx, ErrorBox, Input, Select, Textarea, Toggle, useToast } from '../../components/ui.jsx';
import { newKey } from '../../lib/format.js';
import { useEvent } from './EventLayout.jsx';

const TYPES = [
  ['text', 'Short text'], ['textarea', 'Long text'], ['email', 'Email'], ['phone', 'Phone'], ['number', 'Number'],
  ['dropdown', 'Dropdown'], ['radio', 'Radio buttons'], ['checkbox', 'Checkboxes'], ['date', 'Date'], ['file', 'File upload'],
];
const CHOICE = ['dropdown', 'radio', 'checkbox'];

const PRESETS = [
  { label: 'College / University', type: 'text' },
  { label: 'Course / Branch', type: 'text' },
  { label: 'Year of study', type: 'dropdown', options: ['1st year', '2nd year', '3rd year', '4th year', 'Graduated'] },
  { label: 'Company', type: 'text' },
  { label: 'Designation', type: 'text' },
  { label: 'Age', type: 'number', rules: { min: 1, max: 120 } },
  { label: 'Gender', type: 'radio', options: ['Female', 'Male', 'Other', 'Prefer not to say'] },
  { label: 'Address', type: 'textarea' },
];

const move = (arr, i, dir) => {
  const j = i + dir;
  if (j < 0 || j >= arr.length) return arr;
  const next = [...arr];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
};

const toDraft = (f) => ({ key: f.key, label: f.label, type: f.type, required: f.required, options: f.options || [], rules: f.rules || {}, system_key: f.system_key });

function validate(fields) {
  const errs = {};
  fields.forEach((f, i) => {
    if (!f.label.trim()) errs[i] = 'Give this field a label';
    else if (CHOICE.includes(f.type)) {
      const opts = f.options.map((o) => o.trim()).filter(Boolean);
      if (opts.length === 0) errs[i] = 'Add at least one option';
      else if (new Set(opts.map((o) => o.toLowerCase())).size !== opts.length) errs[i] = 'Options must be unique';
    }
    if (f.rules.min != null && f.rules.max != null && f.rules.min > f.rules.max) errs[i] = 'Min cannot be greater than max';
    if (f.rules.minLength != null && f.rules.maxLength != null && f.rules.minLength > f.rules.maxLength) errs[i] = 'Min length cannot exceed max length';
  });
  return errs;
}

function FieldCard({ f, i, count, error, onChange, onMove, onRemove }) {
  const locked = f.system_key === 'name' || f.system_key === 'email';
  const numRule = (k) => (e) => {
    const v = e.target.value;
    onChange({ rules: { ...f.rules, [k]: v === '' ? undefined : Number(v) } });
  };
  return (
    <Card className={cx('p-4', error && 'border-red-300')}>
      <div className="flex items-start gap-3">
        <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-[1fr_11rem]">
          <Input label="Label" value={f.label} onChange={(e) => onChange({ label: e.target.value })} aria-label={`Field ${i + 1} label`} />
          <Select label="Type" value={f.type} disabled={locked || f.system_key === 'phone'} onChange={(e) => onChange({ type: e.target.value, options: CHOICE.includes(e.target.value) ? (f.options.length ? f.options : ['Option 1']) : [], rules: {} })}>
            {TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </Select>
        </div>
        <div className="flex shrink-0 pt-6">
          <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => onMove(-1)} className="h-8 w-8 rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-30">↑</button>
          <button type="button" aria-label="Move down" disabled={i === count - 1} onClick={() => onMove(1)} className="h-8 w-8 rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-30">↓</button>
          <button type="button" aria-label="Remove field" disabled={locked} title={locked ? 'This field is required for every registration' : 'Remove'} onClick={onRemove} className="h-8 w-8 rounded-lg text-red-600 hover:bg-red-50 disabled:opacity-30">✕</button>
        </div>
      </div>

      {CHOICE.includes(f.type) && (
        <Textarea className="mt-3" rows={3} label="Options (one per line)" value={f.options.join('\n')} onChange={(e) => onChange({ options: e.target.value.split('\n') })} />
      )}

      <div className="mt-3 flex flex-wrap items-end gap-x-6 gap-y-3">
        <Toggle checked={f.required} disabled={locked} onChange={(v) => onChange({ required: v })} label={locked ? 'Mandatory (always)' : 'Mandatory'} />
        {(f.type === 'text' || f.type === 'textarea') && (
          <>
            <label className="text-xs text-slate-600">Min length <input type="number" min="0" className="ml-1 w-20 rounded border border-slate-300 px-2 py-1 text-sm" value={f.rules.minLength ?? ''} onChange={numRule('minLength')} /></label>
            <label className="text-xs text-slate-600">Max length <input type="number" min="1" className="ml-1 w-20 rounded border border-slate-300 px-2 py-1 text-sm" value={f.rules.maxLength ?? ''} onChange={numRule('maxLength')} /></label>
          </>
        )}
        {f.type === 'number' && (
          <>
            <label className="text-xs text-slate-600">Min <input type="number" className="ml-1 w-20 rounded border border-slate-300 px-2 py-1 text-sm" value={f.rules.min ?? ''} onChange={numRule('min')} /></label>
            <label className="text-xs text-slate-600">Max <input type="number" className="ml-1 w-20 rounded border border-slate-300 px-2 py-1 text-sm" value={f.rules.max ?? ''} onChange={numRule('max')} /></label>
          </>
        )}
      </div>
      {error && <p className="mt-2 text-sm text-red-600" role="alert">{error}</p>}
    </Card>
  );
}

export default function FormBuilder() {
  const { bundle, setBundle } = useEvent();
  const toast = useToast();
  const saved = useMemo(() => bundle.fields.map(toDraft), [bundle.fields]);
  const [fields, setFields] = useState(saved);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [preset, setPreset] = useState('');

  const dirty = JSON.stringify(fields) !== JSON.stringify(saved);
  useEffect(() => {
    if (!dirty) return;
    const h = (e) => e.preventDefault();
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);

  const update = (i, patch) => setFields((fs) => fs.map((f, idx) => (idx === i ? { ...f, ...patch } : f)));
  const add = (p) => setFields((fs) => [...fs, { key: newKey(), label: p?.label || 'New field', type: p?.type || 'text', required: false, options: p?.options || [], rules: p?.rules || {}, system_key: null }]);

  async function save() {
    const errs = validate(fields);
    setErrors(errs);
    if (Object.keys(errs).length) return setError('Please fix the highlighted fields.');
    setBusy(true);
    setError('');
    const payload = fields.map((f) => ({ ...f, label: f.label.trim(), options: CHOICE.includes(f.type) ? f.options.map((o) => o.trim()).filter(Boolean) : [] }));
    try {
      const { fields: next } = await api.put(`/api/events/${bundle.event.id}/form`, { fields: payload });
      setBundle((b) => ({ ...b, fields: next }));
      setFields(next.map(toDraft));
      toast.success('Registration form saved');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const theme = bundle.event.page.theme;
  const previewBundle = { ...bundle, fields: fields.map((f) => ({ ...f, options: f.options.filter((o) => o.trim()) })) };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold">Registration form</h2>
            <p className="text-sm text-slate-500">Choose what to collect. This form appears on your public page automatically.</p>
          </div>
          <div className="flex items-center gap-3">
            {dirty && <span className="text-xs font-medium text-amber-600">Unsaved changes</span>}
            <Button onClick={save} loading={busy} disabled={!dirty}>Save form</Button>
          </div>
        </div>
        <ErrorBox message={error} />
        {fields.map((f, i) => (
          <FieldCard key={f.key} f={f} i={i} count={fields.length} error={errors[i]} onChange={(p) => update(i, p)} onMove={(d) => setFields((fs) => move(fs, i, d))} onRemove={() => setFields((fs) => fs.filter((_, idx) => idx !== i))} />
        ))}
        <div className="flex flex-wrap items-end gap-2">
          <div className="w-56">
            <Select label="Quick add" value={preset} onChange={(e) => { const p = PRESETS.find((x) => x.label === e.target.value); if (p) add(p); setPreset(''); }}>
              <option value="">Common fields...</option>
              {PRESETS.filter((p) => !fields.some((f) => f.label === p.label)).map((p) => <option key={p.label}>{p.label}</option>)}
            </Select>
          </div>
          <Button variant="secondary" onClick={() => add()} disabled={fields.length >= 40}>+ Custom field</Button>
        </div>
      </div>

      <aside className="lg:sticky lg:top-24 lg:self-start">
        <p className="mb-2 text-sm font-medium text-slate-600">Live preview</p>
        <div className="lp rounded-xl p-3" style={{ '--lp-primary': theme.primary, '--lp-bg': theme.background, '--lp-text': theme.text, '--lp-font': `'${theme.font}'` }}>
          <RegistrationForm key={JSON.stringify(previewBundle.fields.map((f) => [f.key, f.type, f.options]))} bundle={previewBundle} preview />
        </div>
      </aside>
    </div>
  );
}
