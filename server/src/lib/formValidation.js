import { EMAIL_RE, PHONE_RE } from './schemas.js';

const isEmpty = (v) => v == null || (typeof v === 'string' && v.trim() === '') || (Array.isArray(v) && v.length === 0);

/**
 * Validate a visitor's answers against the event's dynamic form definition.
 * Only keys that exist in the form are kept (unknown keys are dropped).
 * Returns { clean: {key: value}, errors: {key: message} }.
 */
export function validateAnswers(fields, raw) {
  const clean = {};
  const errors = {};
  const input = raw && typeof raw === 'object' ? raw : {};

  for (const f of fields) {
    let v = input[f.key];
    if (typeof v === 'string') v = v.trim();

    if (isEmpty(v)) {
      if (f.required) errors[f.key] = `${f.label} is required`;
      continue;
    }

    const rules = f.rules || {};
    switch (f.type) {
      case 'text':
      case 'textarea': {
        if (typeof v !== 'string') return fail(errors, f, 'Invalid value');
        const max = rules.maxLength ?? (f.type === 'text' ? 255 : 3000);
        if (v.length > max) errors[f.key] = `${f.label} must be at most ${max} characters`;
        else if (rules.minLength && v.length < rules.minLength) errors[f.key] = `${f.label} must be at least ${rules.minLength} characters`;
        else clean[f.key] = v;
        break;
      }
      case 'email':
        if (typeof v !== 'string' || v.length > 254 || !EMAIL_RE.test(v)) errors[f.key] = 'Enter a valid email address';
        else clean[f.key] = v.toLowerCase();
        break;
      case 'phone':
        if (typeof v !== 'string' || !PHONE_RE.test(v)) errors[f.key] = 'Enter a valid phone number';
        else clean[f.key] = v;
        break;
      case 'number': {
        const n = typeof v === 'number' ? v : Number(v);
        if (!Number.isFinite(n)) errors[f.key] = `${f.label} must be a number`;
        else if (rules.min != null && n < rules.min) errors[f.key] = `${f.label} must be at least ${rules.min}`;
        else if (rules.max != null && n > rules.max) errors[f.key] = `${f.label} must be at most ${rules.max}`;
        else clean[f.key] = n;
        break;
      }
      case 'dropdown':
      case 'radio':
        if (typeof v !== 'string' || !f.options.includes(v)) errors[f.key] = 'Choose one of the listed options';
        else clean[f.key] = v;
        break;
      case 'checkbox':
        if (!Array.isArray(v) || !v.every((x) => typeof x === 'string' && f.options.includes(x))) errors[f.key] = 'Choose from the listed options';
        else clean[f.key] = [...new Set(v)];
        break;
      case 'date':
        if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v))) errors[f.key] = 'Enter a valid date';
        else clean[f.key] = v;
        break;
      case 'file':
        if (typeof v !== 'string' || !/^\/uploads\/[\w.-]+$/.test(v)) errors[f.key] = 'Upload a valid file';
        else clean[f.key] = v;
        break;
      default:
        errors[f.key] = 'Unsupported field';
    }
  }
  return { clean, errors };
}

function fail(errors, f, msg) {
  errors[f.key] = msg;
  return { clean: {}, errors };
}
