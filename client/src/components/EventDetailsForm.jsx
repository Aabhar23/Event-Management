import { EMAIL_RE, PHONE_RE } from '../lib/format.js';
import ImageUpload from './ImageUpload.jsx';
import { Input, Select, Textarea } from './ui.jsx';

export const CATEGORIES = ['Conference', 'Workshop', 'Hackathon', 'Meetup', 'Webinar', 'Concert', 'Sports', 'Fest', 'Other'];

export const EMPTY_EVENT = {
  name: '', description: '', category: 'Conference', event_date: '', start_time: '10:00', end_time: '17:00', mode: 'offline', venue: '',
  organizer_name: '', contact_email: '', contact_phone: '', banner_url: '', logo_url: '', promo_video_url: '',
};

/** Step ids: basics | when | organizer. Validates only the requested sections. */
export function validateEvent(v, sections = ['basics', 'when', 'organizer']) {
  const e = {};
  if (sections.includes('basics')) {
    if (v.name.trim().length < 3) e.name = 'Event name is required (min 3 characters)';
    if (!v.category) e.category = 'Choose a category';
  }
  if (sections.includes('when')) {
    if (!v.event_date) e.event_date = 'Pick the event date';
    if (!v.start_time) e.start_time = 'Required';
    if (!v.end_time) e.end_time = 'Required';
    else if (v.start_time && v.end_time <= v.start_time) e.end_time = 'End time must be after start time';
    if (!v.venue.trim()) e.venue = v.mode === 'online' ? 'Add a meeting link or platform' : 'Add the venue or location';
  }
  if (sections.includes('organizer')) {
    if (!v.organizer_name.trim()) e.organizer_name = 'Organizer name is required';
    if (v.contact_email && !EMAIL_RE.test(v.contact_email.trim())) e.contact_email = 'Enter a valid email address';
    if (v.contact_phone && !PHONE_RE.test(v.contact_phone.trim())) e.contact_phone = 'Enter a valid phone number';
    if (v.promo_video_url && !/^https?:\/\/\S+$/i.test(v.promo_video_url.trim())) e.promo_video_url = 'Enter a valid http(s) link';
  }
  return e;
}

/** Normalise form values into the API payload. */
export const toPayload = (v) => ({
  ...v,
  name: v.name.trim(), description: v.description.trim(), venue: v.venue.trim(), organizer_name: v.organizer_name.trim(),
  contact_email: v.contact_email.trim(), contact_phone: v.contact_phone.trim(),
  banner_url: v.banner_url || null, logo_url: v.logo_url || null, promo_video_url: v.promo_video_url?.trim() || null,
});

export function fromEvent(ev) {
  const out = { ...EMPTY_EVENT };
  for (const k of Object.keys(EMPTY_EVENT)) out[k] = ev[k] ?? EMPTY_EVENT[k];
  out.event_date = String(out.event_date).slice(0, 10);
  out.start_time = String(out.start_time).slice(0, 5);
  out.end_time = String(out.end_time).slice(0, 5);
  return out;
}

export function BasicsSection({ values, errors, set }) {
  return (
    <div className="space-y-4">
      <Input label="Event name" required value={values.name} error={errors.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. TechFest 2027" />
      <Select label="Category" required value={values.category} error={errors.category} onChange={(e) => set('category', e.target.value)}>
        {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
      </Select>
      <Textarea label="Description" rows={5} value={values.description} error={errors.description} onChange={(e) => set('description', e.target.value)} hint="A short summary. You can add more on the landing page." />
    </div>
  );
}

export function WhenWhereSection({ values, errors, set }) {
  return (
    <div className="space-y-4">
      <Input label="Date" type="date" required value={values.event_date} error={errors.event_date} onChange={(e) => set('event_date', e.target.value)} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Start time" type="time" required value={values.start_time} error={errors.start_time} onChange={(e) => set('start_time', e.target.value)} />
        <Input label="End time" type="time" required value={values.end_time} error={errors.end_time} onChange={(e) => set('end_time', e.target.value)} />
      </div>
      <Select label="Mode" value={values.mode} onChange={(e) => set('mode', e.target.value)}>
        <option value="offline">Offline (in person)</option>
        <option value="online">Online</option>
      </Select>
      <Input
        label={values.mode === 'online' ? 'Meeting link or platform' : 'Venue / location'}
        required
        value={values.venue}
        error={errors.venue}
        onChange={(e) => set('venue', e.target.value)}
        placeholder={values.mode === 'online' ? 'https://meet.google.com/...' : 'Hall name, address, city'}
      />
    </div>
  );
}

export function OrganizerSection({ values, errors, set }) {
  return (
    <div className="space-y-5">
      <Input label="Organizer name" required value={values.organizer_name} error={errors.organizer_name} onChange={(e) => set('organizer_name', e.target.value)} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Contact email" type="email" value={values.contact_email} error={errors.contact_email} onChange={(e) => set('contact_email', e.target.value)} />
        <Input label="Contact phone" type="tel" value={values.contact_phone} error={errors.contact_phone} onChange={(e) => set('contact_phone', e.target.value)} />
      </div>
      <ImageUpload label="Event banner" value={values.banner_url} onChange={(u) => set('banner_url', u)} hint="Wide image, e.g. 1600x600. Shown at the top of your landing page." />
      <ImageUpload label="Event logo" shape="square" value={values.logo_url} onChange={(u) => set('logo_url', u)} />
      <Input label="Promotional video link" type="url" value={values.promo_video_url || ''} error={errors.promo_video_url} onChange={(e) => set('promo_video_url', e.target.value)} placeholder="https://www.youtube.com/watch?v=..." hint="Optional. YouTube or Vimeo." />
    </div>
  );
}
