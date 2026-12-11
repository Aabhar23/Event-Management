import { newId } from './util.js';

const key = () => `f_${newId().slice(0, 8)}`;

export function defaultFormFields() {
  return [
    { key: 'full_name', label: 'Full name', type: 'text', required: true, options: [], rules: {}, system_key: 'name' },
    { key: 'email', label: 'Email address', type: 'email', required: true, options: [], rules: {}, system_key: 'email' },
    { key: 'phone', label: 'Phone number', type: 'phone', required: false, options: [], rules: {}, system_key: 'phone' },
  ];
}

/** Starter landing page generated from the event's basic details. */
export function defaultPage(ev) {
  const section = (type, title, data) => ({ id: `s_${newId().slice(0, 8)}`, type, title, enabled: true, data });
  return {
    template: 'modern',
    theme: { primary: '#4f46e5', background: '#ffffff', text: '#111827', font: 'Inter' },
    headline: ev.name,
    subheadline: ev.description ? ev.description.slice(0, 200) : '',
    ctaText: 'Register now',
    sections: [
      section('about', 'About the event', { body: ev.description || '', highlights: [] }),
      section('schedule', 'Event schedule', { items: [] }),
      section('venue', 'Venue details', { address: ev.venue, details: '', mapUrl: '' }),
      section('contact', 'Contact us', { email: ev.contact_email || '', phone: ev.contact_phone || '', text: '' }),
    ],
  };
}

export { key as newFieldKey };
