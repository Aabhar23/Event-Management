import { useEffect, useMemo, useState } from 'react';
import { api } from '../../api.js';
import ImageUpload from '../../components/ImageUpload.jsx';
import LandingPage, { SECTION_TYPES } from '../../components/LandingPage.jsx';
import { Button, Card, cx, ErrorBox, Input, Select, Textarea, Toggle, useToast } from '../../components/ui.jsx';
import { useEvent } from './EventLayout.jsx';

const FONTS = ['Inter', 'Poppins', 'Playfair Display', 'Merriweather', 'Space Grotesk'];
const TEMPLATES = [
  ['modern', 'Modern', 'Full-width hero with a sticky registration card beside the content.'],
  ['classic', 'Classic', 'Centered, single-column layout. Clean and simple.'],
];
const rid = () => `s_${Math.random().toString(36).slice(2, 10)}`;

const EMPTY_DATA = {
  about: () => ({ body: '', highlights: [] }),
  schedule: () => ({ items: [] }),
  speakers: () => ({ items: [] }),
  sponsors: () => ({ items: [] }),
  venue: () => ({ address: '', details: '', mapUrl: '' }),
  faqs: () => ({ items: [] }),
  contact: () => ({ email: '', phone: '', text: '' }),
  gallery: () => ({ images: [], videoUrl: '' }),
};

const move = (arr, i, dir) => {
  const j = i + dir;
  if (j < 0 || j >= arr.length) return arr;
  const next = [...arr];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
};

function IconBtn({ label, onClick, disabled, children, danger }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} disabled={disabled} className={cx('flex h-8 w-8 items-center justify-center rounded-lg text-sm hover:bg-slate-100 disabled:opacity-30', danger ? 'text-red-600 hover:bg-red-50' : 'text-slate-600')}>
      {children}
    </button>
  );
}

/** Generic editor for an array of objects (schedule items, speakers, FAQs...). */
function ItemsEditor({ items, onChange, fields, blank, addLabel }) {
  const update = (i, patch) => onChange(items.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));
  return (
    <div className="space-y-3">
      {items.map((it, i) => (
        <div key={i} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">#{i + 1}</span>
            <div className="flex">
              <IconBtn label="Move up" disabled={i === 0} onClick={() => onChange(move(items, i, -1))}>↑</IconBtn>
              <IconBtn label="Move down" disabled={i === items.length - 1} onClick={() => onChange(move(items, i, 1))}>↓</IconBtn>
              <IconBtn label="Remove" danger onClick={() => onChange(items.filter((_, idx) => idx !== i))}>✕</IconBtn>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {fields.map((f) =>
              f.type === 'image' ? (
                <div key={f.key} className="sm:col-span-2"><ImageUpload label={f.label} shape="square" value={it[f.key]} onChange={(u) => update(i, { [f.key]: u })} /></div>
              ) : f.type === 'textarea' ? (
                <Textarea key={f.key} className="sm:col-span-2" rows={2} label={f.label} value={it[f.key] || ''} onChange={(e) => update(i, { [f.key]: e.target.value })} />
              ) : (
                <Input key={f.key} label={f.label} value={it[f.key] || ''} placeholder={f.placeholder} onChange={(e) => update(i, { [f.key]: e.target.value })} />
              ),
            )}
          </div>
        </div>
      ))}
      <Button variant="secondary" size="sm" onClick={() => onChange([...items, blank()])}>+ {addLabel}</Button>
    </div>
  );
}

function SectionBody({ section, set }) {
  const d = section.data;
  const setData = (patch) => set({ data: { ...d, ...patch } });
  switch (section.type) {
    case 'about':
      return (
        <div className="space-y-4">
          <Textarea label="Description" rows={6} value={d.body} onChange={(e) => setData({ body: e.target.value })} />
          <div>
            <p className="mb-1.5 text-sm font-medium text-slate-700">Highlights</p>
            <div className="space-y-2">
              {d.highlights.map((h, i) => (
                <div key={i} className="flex gap-2">
                  <input className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" value={h} onChange={(e) => setData({ highlights: d.highlights.map((x, j) => (j === i ? e.target.value : x)) })} placeholder="e.g. 20+ expert speakers" />
                  <IconBtn label="Remove highlight" danger onClick={() => setData({ highlights: d.highlights.filter((_, j) => j !== i) })}>✕</IconBtn>
                </div>
              ))}
              <Button variant="secondary" size="sm" onClick={() => setData({ highlights: [...d.highlights, ''] })}>+ Add highlight</Button>
            </div>
          </div>
        </div>
      );
    case 'schedule':
      return <ItemsEditor items={d.items} onChange={(items) => setData({ items })} addLabel="Add schedule item" blank={() => ({ time: '', title: '', description: '' })} fields={[{ key: 'time', label: 'Time', placeholder: '10:00 AM' }, { key: 'title', label: 'Title' }, { key: 'description', label: 'Description', type: 'textarea' }]} />;
    case 'speakers':
      return <ItemsEditor items={d.items} onChange={(items) => setData({ items })} addLabel="Add speaker" blank={() => ({ name: '', role: '', bio: '', photo: '' })} fields={[{ key: 'name', label: 'Name' }, { key: 'role', label: 'Role / company' }, { key: 'bio', label: 'Short bio', type: 'textarea' }, { key: 'photo', label: 'Photo', type: 'image' }]} />;
    case 'sponsors':
      return <ItemsEditor items={d.items} onChange={(items) => setData({ items })} addLabel="Add sponsor" blank={() => ({ name: '', logo: '', url: '' })} fields={[{ key: 'name', label: 'Name' }, { key: 'url', label: 'Website', placeholder: 'https://' }, { key: 'logo', label: 'Logo', type: 'image' }]} />;
    case 'faqs':
      return <ItemsEditor items={d.items} onChange={(items) => setData({ items })} addLabel="Add question" blank={() => ({ q: '', a: '' })} fields={[{ key: 'q', label: 'Question' }, { key: 'a', label: 'Answer', type: 'textarea' }]} />;
    case 'venue':
      return (
        <div className="space-y-4">
          <Input label="Address / location" value={d.address} onChange={(e) => setData({ address: e.target.value })} />
          <Textarea label="Directions & details" rows={3} value={d.details} onChange={(e) => setData({ details: e.target.value })} hint="Parking, landmarks, how to join online..." />
          <Input label="Map link" value={d.mapUrl} onChange={(e) => setData({ mapUrl: e.target.value })} placeholder="https://maps.google.com/..." />
        </div>
      );
    case 'contact':
      return (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Email" type="email" value={d.email} onChange={(e) => setData({ email: e.target.value })} />
            <Input label="Phone" value={d.phone} onChange={(e) => setData({ phone: e.target.value })} />
          </div>
          <Textarea label="Message" rows={2} value={d.text} onChange={(e) => setData({ text: e.target.value })} />
        </div>
      );
    case 'gallery':
      return (
        <div className="space-y-4">
          <Input label="Promotional video link" value={d.videoUrl} onChange={(e) => setData({ videoUrl: e.target.value })} placeholder="https://www.youtube.com/watch?v=..." hint="YouTube or Vimeo" />
          <div className="space-y-3">
            {d.images.map((src, i) => (
              <div key={i} className="flex items-start gap-2">
                <ImageUpload shape="small" value={src} onChange={(u) => setData({ images: u ? d.images.map((x, j) => (j === i ? u : x)) : d.images.filter((_, j) => j !== i) })} />
              </div>
            ))}
            {d.images.length < 12 && <Button variant="secondary" size="sm" onClick={() => setData({ images: [...d.images, ''] })}>+ Add image</Button>}
          </div>
        </div>
      );
    default:
      return null;
  }
}

function SectionCard({ section, index, count, onChange, onMove, onRemove }) {
  const [open, setOpen] = useState(false);
  const meta = SECTION_TYPES[section.type];
  return (
    <Card className={cx(!section.enabled && 'opacity-70')}>
      <div className="flex items-center gap-2 p-3">
        <button type="button" onClick={() => setOpen((o) => !o)} className="flex min-w-0 flex-1 items-center gap-2 text-left" aria-expanded={open}>
          <span aria-hidden="true">{meta.icon}</span>
          <span className="truncate font-medium">{section.title || meta.label}</span>
          <span className="text-xs text-slate-400">{open ? '▲' : '▼'}</span>
        </button>
        <Toggle checked={section.enabled} onChange={(v) => onChange({ enabled: v })} label="Visible" />
        <IconBtn label="Move section up" disabled={index === 0} onClick={() => onMove(-1)}>↑</IconBtn>
        <IconBtn label="Move section down" disabled={index === count - 1} onClick={() => onMove(1)}>↓</IconBtn>
        <IconBtn label="Remove section" danger onClick={onRemove}>🗑</IconBtn>
      </div>
      {open && (
        <div className="space-y-4 border-t border-slate-100 p-4">
          <Input label="Section heading" value={section.title} onChange={(e) => onChange({ title: e.target.value })} placeholder={meta.label} />
          <SectionBody section={section} set={onChange} />
        </div>
      )}
    </Card>
  );
}

function ColorInput({ label, value, onChange }) {
  return (
    <label className="block text-sm font-medium text-slate-700">
      {label}
      <div className="mt-1.5 flex items-center gap-2">
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="h-10 w-12 cursor-pointer rounded border border-slate-300 bg-white p-1" />
        <code className="text-xs text-slate-500">{value}</code>
      </div>
    </label>
  );
}

export default function PageBuilder() {
  const { bundle, setBundle } = useEvent();
  const toast = useToast();
  const saved = bundle.event.page;
  const [page, setPage] = useState(saved);
  const [view, setView] = useState('edit');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [addType, setAddType] = useState('speakers');

  const dirty = useMemo(() => JSON.stringify(page) !== JSON.stringify(saved), [page, saved]);
  useEffect(() => {
    if (!dirty) return;
    const h = (e) => e.preventDefault();
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);

  const setTheme = (patch) => setPage((p) => ({ ...p, theme: { ...p.theme, ...patch } }));
  const setSection = (id, patch) => setPage((p) => ({ ...p, sections: p.sections.map((s) => (s.id === id ? { ...s, ...patch } : s)) }));

  async function save() {
    setBusy(true);
    setError('');
    try {
      const { page: next } = await api.put(`/api/events/${bundle.event.id}/page`, page);
      setBundle((b) => ({ ...b, event: { ...b.event, page: next } }));
      setPage(next);
      toast.success('Landing page saved');
    } catch (err) {
      const where = Object.keys(err.details || {})[0];
      setError(where ? `${err.message} (${where.replace(/\./g, ' › ')})` : err.message);
    } finally {
      setBusy(false);
    }
  }

  function addSection() {
    const section = { id: rid(), type: addType, title: SECTION_TYPES[addType].label, enabled: true, data: EMPTY_DATA[addType]() };
    setPage((p) => ({ ...p, sections: [...p.sections, section] }));
  }

  const toolbar = (
    <div className="sticky top-16 z-20 -mx-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur">
      <div className="inline-flex rounded-lg bg-slate-100 p-1" role="tablist">
        {[['edit', 'Edit'], ['preview', 'Preview']].map(([v, l]) => (
          <button key={v} role="tab" aria-selected={view === v} onClick={() => setView(v)} className={cx('rounded-md px-4 py-1.5 text-sm font-medium', view === v ? 'bg-white shadow-sm' : 'text-slate-600')}>{l}</button>
        ))}
      </div>
      <div className="flex items-center gap-3">
        {dirty && <span className="text-xs font-medium text-amber-600">Unsaved changes</span>}
        {dirty && <Button variant="ghost" size="sm" onClick={() => setPage(saved)}>Discard</Button>}
        <Button onClick={save} loading={busy} disabled={!dirty}>Save page</Button>
      </div>
    </div>
  );

  if (view === 'preview') {
    return (
      <div>
        {toolbar}
        <p className="mt-3 rounded-lg bg-amber-50 px-4 py-2 text-sm text-amber-800">Preview of your {dirty ? 'unsaved ' : ''}page. This is exactly what visitors will see. The form is disabled here.</p>
        <div className="mt-4 overflow-hidden rounded-xl border border-slate-300 shadow-sm">
          <LandingPage bundle={bundle} page={page} preview />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {toolbar}
      <ErrorBox message={error} />

      <Card className="p-5">
        <h2 className="font-semibold">Template</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {TEMPLATES.map(([id, name, desc]) => (
            <button key={id} type="button" onClick={() => setPage({ ...page, template: id })} aria-pressed={page.template === id} className={cx('rounded-xl border-2 p-4 text-left transition', page.template === id ? 'border-brand-600 bg-brand-50' : 'border-slate-200 hover:border-slate-300')}>
              <p className="font-semibold">{name}</p>
              <p className="mt-1 text-sm text-slate-600">{desc}</p>
            </button>
          ))}
        </div>
      </Card>

      <Card className="space-y-4 p-5">
        <h2 className="font-semibold">Hero & headings</h2>
        <Input label="Page headline" value={page.headline} onChange={(e) => setPage({ ...page, headline: e.target.value })} />
        <Textarea label="Sub-headline" rows={2} value={page.subheadline} onChange={(e) => setPage({ ...page, subheadline: e.target.value })} />
        <Input label="Register button text" value={page.ctaText} onChange={(e) => setPage({ ...page, ctaText: e.target.value })} />
        <p className="text-sm text-slate-500">Banner and logo images are set under the <b>Details</b> tab.</p>
      </Card>

      <Card className="p-5">
        <h2 className="font-semibold">Appearance</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-4">
          <ColorInput label="Primary colour" value={page.theme.primary} onChange={(v) => setTheme({ primary: v })} />
          <ColorInput label="Background" value={page.theme.background} onChange={(v) => setTheme({ background: v })} />
          <ColorInput label="Text colour" value={page.theme.text} onChange={(v) => setTheme({ text: v })} />
          <Select label="Font" value={page.theme.font} onChange={(e) => setTheme({ font: e.target.value })}>
            {FONTS.map((f) => <option key={f}>{f}</option>)}
          </Select>
        </div>
      </Card>

      <div className="space-y-3">
        <h2 className="font-semibold">Sections <span className="text-sm font-normal text-slate-500">(reorder with the arrows)</span></h2>
        {page.sections.length === 0 && <p className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">No sections yet. Add one below.</p>}
        {page.sections.map((s, i) => (
          <SectionCard
            key={s.id}
            section={s}
            index={i}
            count={page.sections.length}
            onChange={(patch) => setSection(s.id, patch)}
            onMove={(dir) => setPage((p) => ({ ...p, sections: move(p.sections, i, dir) }))}
            onRemove={() => setPage((p) => ({ ...p, sections: p.sections.filter((x) => x.id !== s.id) }))}
          />
        ))}
        <div className="flex flex-wrap items-end gap-2 pt-2">
          <div className="w-56">
            <Select label="Add a section" value={addType} onChange={(e) => setAddType(e.target.value)}>
              {Object.entries(SECTION_TYPES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </Select>
          </div>
          <Button variant="secondary" onClick={addSection} disabled={page.sections.length >= 20}>+ Add section</Button>
        </div>
      </div>
    </div>
  );
}
