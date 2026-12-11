import { z } from 'zod';

export const PHONE_RE = /^\+?[0-9\s\-()]{7,15}$/;
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export const CATEGORIES = ['Conference', 'Workshop', 'Hackathon', 'Meetup', 'Webinar', 'Concert', 'Sports', 'Fest', 'Other'];
export const FONTS = ['Inter', 'Poppins', 'Playfair Display', 'Merriweather', 'Space Grotesk'];
export const TEMPLATES = ['modern', 'classic'];
export const FIELD_TYPES = ['text', 'textarea', 'email', 'phone', 'number', 'dropdown', 'radio', 'checkbox', 'date', 'file'];

const str = (max, min = 0) => z.string().trim().min(min).max(max);
const email = z.string().trim().toLowerCase().max(254).regex(EMAIL_RE, 'Enter a valid email address');
const phone = z.string().trim().regex(PHONE_RE, 'Enter a valid phone number');
const optionalPhone = z.union([z.literal(''), phone]).default('');
const optionalEmail = z.union([z.literal(''), email]).default('');
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a hex colour like #4f46e5');

// Only our own uploads or absolute http(s) URLs are allowed (blocks javascript: URLs).
const isSafeUrl = (v) => v === '' || /^\/uploads\/[\w.-]+$/.test(v) || /^https?:\/\/\S+$/i.test(v);
const safeUrl = z.string().trim().max(600).refine(isSafeUrl, 'Enter a valid http(s) URL').default('');
const nullableUrl = z.union([z.null(), z.literal(''), safeUrl]).transform((v) => v || null).default(null);

export const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72)
  .regex(/[A-Za-z]/, 'Password needs a letter')
  .regex(/[0-9]/, 'Password needs a number');

export const orgRegisterSchema = z.object({
  name: str(100, 2),
  email,
  phone,
  password,
  description: str(1000).default(''),
});

export const loginSchema = z.object({ email, password: z.string().min(1).max(72) });

export const eventDetailsSchema = z
  .object({
    name: str(120, 3),
    description: str(5000).default(''),
    category: z.enum(CATEGORIES),
    event_date: z.string().regex(DATE_RE, 'Pick a valid date'),
    start_time: z.string().regex(TIME_RE, 'Use HH:MM'),
    end_time: z.string().regex(TIME_RE, 'Use HH:MM'),
    mode: z.enum(['online', 'offline']),
    venue: str(300, 1),
    organizer_name: str(120, 1),
    contact_email: optionalEmail,
    contact_phone: optionalPhone,
    banner_url: nullableUrl,
    logo_url: nullableUrl,
    promo_video_url: nullableUrl,
  })
  .refine((e) => e.end_time > e.start_time, { path: ['end_time'], message: 'End time must be after start time' })
  .refine((e) => !Number.isNaN(Date.parse(e.event_date)), { path: ['event_date'], message: 'Pick a valid date' });

// ---------- Landing page ----------
const sectionBase = { id: str(40, 1), title: str(100).default(''), enabled: z.boolean().default(true) };
const item = (shape, max = 40) => z.array(z.object(shape)).max(max).default([]);

export const sectionSchema = z.discriminatedUnion('type', [
  z.object({
    ...sectionBase,
    type: z.literal('about'),
    data: z.object({ body: str(5000).default(''), highlights: z.array(str(200)).max(12).default([]) }),
  }),
  z.object({
    ...sectionBase,
    type: z.literal('schedule'),
    data: z.object({ items: item({ time: str(40).default(''), title: str(150).default(''), description: str(500).default('') }) }),
  }),
  z.object({
    ...sectionBase,
    type: z.literal('speakers'),
    data: z.object({ items: item({ name: str(100).default(''), role: str(150).default(''), bio: str(500).default(''), photo: safeUrl }, 30) }),
  }),
  z.object({
    ...sectionBase,
    type: z.literal('sponsors'),
    data: z.object({ items: item({ name: str(100).default(''), logo: safeUrl, url: safeUrl }, 30) }),
  }),
  z.object({
    ...sectionBase,
    type: z.literal('venue'),
    data: z.object({ address: str(500).default(''), details: str(2000).default(''), mapUrl: safeUrl }),
  }),
  z.object({
    ...sectionBase,
    type: z.literal('faqs'),
    data: z.object({ items: item({ q: str(300).default(''), a: str(2000).default('') }, 30) }),
  }),
  z.object({
    ...sectionBase,
    type: z.literal('contact'),
    data: z.object({ email: optionalEmail, phone: optionalPhone, text: str(1000).default('') }),
  }),
  z.object({
    ...sectionBase,
    type: z.literal('gallery'),
    data: z.object({ images: z.array(safeUrl).max(12).default([]), videoUrl: safeUrl }),
  }),
]);

export const pageSchema = z.object({
  template: z.enum(TEMPLATES).default('modern'),
  theme: z.object({
    primary: hex.default('#4f46e5'),
    background: hex.default('#ffffff'),
    text: hex.default('#111827'),
    font: z.enum(FONTS).default('Inter'),
  }),
  headline: str(150).default(''),
  subheadline: str(300).default(''),
  ctaText: str(40).default('Register now'),
  sections: z.array(sectionSchema).max(20),
});

// ---------- Registration form ----------
export const formFieldSchema = z
  .object({
    key: z.string().regex(/^[a-z0-9_]{1,40}$/, 'Invalid field key'),
    label: str(100, 1),
    type: z.enum(FIELD_TYPES),
    required: z.boolean().default(false),
    options: z.array(str(100, 1)).max(30).default([]),
    rules: z
      .object({
        minLength: z.number().int().min(0).max(5000).optional(),
        maxLength: z.number().int().min(1).max(5000).optional(),
        min: z.number().optional(),
        max: z.number().optional(),
      })
      .default({}),
    system_key: z.enum(['name', 'email', 'phone']).nullable().default(null),
  })
  .refine((f) => !['dropdown', 'radio', 'checkbox'].includes(f.type) || f.options.length > 0, {
    path: ['options'],
    message: 'Add at least one option',
  })
  .refine((f) => new Set(f.options.map((o) => o.toLowerCase())).size === f.options.length, {
    path: ['options'],
    message: 'Options must be unique',
  });

export const formSchema = z
  .object({ fields: z.array(formFieldSchema).min(2).max(40) })
  .superRefine((val, ctx) => {
    const keys = new Set();
    for (const [i, f] of val.fields.entries()) {
      if (keys.has(f.key)) ctx.addIssue({ code: 'custom', path: ['fields', i, 'key'], message: 'Duplicate field' });
      keys.add(f.key);
    }
    for (const sk of ['name', 'email']) {
      const f = val.fields.find((x) => x.system_key === sk);
      if (!f) ctx.addIssue({ code: 'custom', path: ['fields'], message: `The ${sk} field is required` });
      else if (!f.required) ctx.addIssue({ code: 'custom', path: ['fields'], message: `The ${sk} field must stay mandatory` });
    }
    const email = val.fields.find((x) => x.system_key === 'email');
    if (email && email.type !== 'email') ctx.addIssue({ code: 'custom', path: ['fields'], message: 'The email field must be of type email' });
  });

// ---------- Tickets ----------
export const ticketsSchema = z
  .object({
    max_registrations: z.number().int().min(1).max(1_000_000).nullable().default(null),
    reg_start: z.union([z.null(), z.literal(''), z.iso.datetime({ offset: true })]).transform((v) => v || null).default(null),
    reg_end: z.union([z.null(), z.literal(''), z.iso.datetime({ offset: true })]).transform((v) => v || null).default(null),
    tickets: z
      .array(
        z.object({
          id: z.uuid().optional(),
          name: str(60, 1),
          description: str(300).default(''),
          quantity: z.number().int().min(0).max(1_000_000),
        }),
      )
      .max(10),
  })
  .refine((v) => !v.reg_start || !v.reg_end || new Date(v.reg_end) > new Date(v.reg_start), {
    path: ['reg_end'],
    message: 'Registration end must be after the start',
  })
  .refine((v) => new Set(v.tickets.map((t) => t.name.toLowerCase())).size === v.tickets.length, {
    path: ['tickets'],
    message: 'Ticket names must be unique',
  });

export const registerSchema = z.object({
  ticketId: z.uuid('Choose a ticket category'),
  answers: z.record(z.string(), z.unknown()).default({}),
});

/** Parse with zod and throw a 400 with per-field messages. */
export function parse(schema, data) {
  const result = schema.safeParse(data);
  if (result.success) return result.data;
  const fields = {};
  for (const issue of result.error.issues) {
    const path = issue.path.join('.') || '_';
    if (!fields[path]) fields[path] = issue.message;
  }
  const first = Object.values(fields)[0];
  const err = new Error(first || 'Invalid input');
  err.status = 400;
  err.details = fields;
  throw err;
}
