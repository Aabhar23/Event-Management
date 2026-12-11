import { EMAIL_RE, PHONE_RE } from './format.js';

const isEmpty = (v) => v == null || (typeof v === 'string' && v.trim() === '') || (Array.isArray(v) && v.length === 0);

/** Client-side mirror of the server's dynamic-form validation (the server stays authoritative). */
export function validateAnswers(fields, values) {
  const errors = {};
  for (const f of fields) {
    const raw = values[f.key];
    const v = typeof raw === 'string' ? raw.trim() : raw;
    if (isEmpty(v)) {
      if (f.required) errors[f.key] = `${f.label} is required`;
      continue;
    }
    const r = f.rules || {};
    switch (f.type) {
      case 'text':
      case 'textarea':
        if (r.minLength && v.length < r.minLength) errors[f.key] = `Must be at least ${r.minLength} characters`;
        else if (v.length > (r.maxLength ?? (f.type === 'text' ? 255 : 3000))) errors[f.key] = `Must be at most ${r.maxLength ?? (f.type === 'text' ? 255 : 3000)} characters`;
        break;
      case 'email':
        if (!EMAIL_RE.test(v)) errors[f.key] = 'Enter a valid email address';
        break;
      case 'phone':
        if (!PHONE_RE.test(v)) errors[f.key] = 'Enter a valid phone number';
        break;
      case 'number': {
        const n = Number(v);
        if (!Number.isFinite(n)) errors[f.key] = 'Enter a number';
        else if (r.min != null && n < r.min) errors[f.key] = `Must be at least ${r.min}`;
        else if (r.max != null && n > r.max) errors[f.key] = `Must be at most ${r.max}`;
        break;
      }
      default:
    }
  }
  return errors;
}
