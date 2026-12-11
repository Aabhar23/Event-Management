import { fmtDate, fmtTime, REASON_TEXT } from '../lib/format.js';
import RegistrationForm from './RegistrationForm.jsx';

export const SECTION_TYPES = {
  about: { label: 'About the event', icon: '📖' },
  schedule: { label: 'Event schedule', icon: '🗓️' },
  speakers: { label: 'Speakers / Guests', icon: '🎤' },
  sponsors: { label: 'Sponsors', icon: '🤝' },
  venue: { label: 'Venue details', icon: '📍' },
  faqs: { label: 'FAQs', icon: '❓' },
  contact: { label: 'Contact information', icon: '✉️' },
  gallery: { label: 'Gallery & video', icon: '🖼️' },
};

function videoEmbed(url) {
  if (!url) return null;
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([\w-]{11})/);
  if (yt) return `https://www.youtube.com/embed/${yt[1]}`;
  const vm = url.match(/vimeo\.com\/(\d+)/);
  return vm ? `https://player.vimeo.com/video/${vm[1]}` : null;
}

const Title = ({ children }) => <h2 className="mb-4 text-2xl font-bold">{children}</h2>;
const Para = ({ text }) => (text ? <p className="whitespace-pre-line leading-relaxed">{text}</p> : null);
const safeHref = (u) => (/^https?:\/\//i.test(u) || u?.startsWith('/uploads/') ? u : undefined);

const RENDERERS = {
  about: ({ data }) => (
    <>
      <Para text={data.body} />
      {data.highlights?.length > 0 && (
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {data.highlights.map((h, i) => (
            <li key={i} className="lp-card flex items-start gap-2 rounded-lg p-3 text-sm"><span className="lp-accent">✦</span> {h}</li>
          ))}
        </ul>
      )}
    </>
  ),
  schedule: ({ data }) => (
    <ol className="space-y-3">
      {data.items?.map((it, i) => (
        <li key={i} className="lp-card flex gap-4 rounded-lg p-4">
          <span className="lp-accent w-24 shrink-0 text-sm font-semibold">{it.time}</span>
          <div className="min-w-0">
            <p className="font-semibold">{it.title}</p>
            {it.description && <p className="lp-muted mt-0.5 text-sm">{it.description}</p>}
          </div>
        </li>
      ))}
    </ol>
  ),
  speakers: ({ data }) => (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {data.items?.map((s, i) => (
        <div key={i} className="lp-card rounded-xl p-4 text-center">
          {s.photo ? (
            <img src={s.photo} alt={s.name} loading="lazy" className="mx-auto h-24 w-24 rounded-full object-cover" />
          ) : (
            <div className="lp-btn mx-auto flex h-24 w-24 items-center justify-center rounded-full text-3xl font-bold">{(s.name || '?').charAt(0).toUpperCase()}</div>
          )}
          <p className="mt-3 font-semibold">{s.name}</p>
          {s.role && <p className="lp-accent text-sm">{s.role}</p>}
          {s.bio && <p className="lp-muted mt-2 text-sm">{s.bio}</p>}
        </div>
      ))}
    </div>
  ),
  sponsors: ({ data }) => (
    <div className="flex flex-wrap items-center gap-4">
      {data.items?.map((s, i) => {
        const inner = s.logo ? <img src={s.logo} alt={s.name} loading="lazy" className="max-h-14 max-w-[8rem] object-contain" /> : <span className="font-semibold">{s.name}</span>;
        return safeHref(s.url) ? (
          <a key={i} href={safeHref(s.url)} target="_blank" rel="noopener noreferrer nofollow" className="lp-card flex h-20 min-w-[8rem] items-center justify-center rounded-xl px-5">{inner}</a>
        ) : (
          <div key={i} className="lp-card flex h-20 min-w-[8rem] items-center justify-center rounded-xl px-5">{inner}</div>
        );
      })}
    </div>
  ),
  venue: ({ data, event }) => (
    <div className="lp-card rounded-xl p-5">
      <p className="font-semibold">{event.mode === 'online' ? '🌐 Online event' : '📍 In person'}</p>
      <p className="mt-1">{data.address || event.venue}</p>
      <Para text={data.details} />
      {safeHref(data.mapUrl) && <a href={safeHref(data.mapUrl)} target="_blank" rel="noopener noreferrer" className="lp-accent mt-3 inline-block text-sm font-medium underline">Open in maps ↗</a>}
    </div>
  ),
  faqs: ({ data }) => (
    <div className="space-y-2">
      {data.items?.map((f, i) => (
        <details key={i} className="lp-card group rounded-lg p-4">
          <summary className="cursor-pointer list-none font-medium after:float-right after:content-['+'] group-open:after:content-['−']">{f.q}</summary>
          <p className="lp-muted mt-2 whitespace-pre-line text-sm">{f.a}</p>
        </details>
      ))}
    </div>
  ),
  contact: ({ data, event }) => {
    const email = data.email || event.contact_email;
    const phone = data.phone || event.contact_phone;
    return (
      <div className="lp-card space-y-1 rounded-xl p-5 text-sm">
        <Para text={data.text} />
        {email && <p>✉️ <a className="lp-accent underline" href={`mailto:${email}`}>{email}</a></p>}
        {phone && <p>📞 <a className="lp-accent underline" href={`tel:${phone.replace(/\s/g, '')}`}>{phone}</a></p>}
        {event.organizer_name && <p className="lp-muted">Organised by {event.organizer_name}</p>}
      </div>
    );
  },
  gallery: ({ data }) => {
    const embed = videoEmbed(data.videoUrl);
    return (
      <div className="space-y-4">
        {embed && (
          <div className="aspect-video overflow-hidden rounded-xl">
            <iframe src={embed} title="Event video" className="h-full w-full" allow="accelerometer; encrypted-media; picture-in-picture" allowFullScreen loading="lazy" />
          </div>
        )}
        {data.videoUrl && !embed && safeHref(data.videoUrl) && <a href={safeHref(data.videoUrl)} target="_blank" rel="noopener noreferrer" className="lp-accent underline">Watch the video ↗</a>}
        {data.images?.length > 0 && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {data.images.map((src, i) => <img key={i} src={src} alt="" loading="lazy" className="aspect-[4/3] w-full rounded-lg object-cover" />)}
          </div>
        )}
      </div>
    );
  },
};

function hasContent(s) {
  const d = s.data;
  switch (s.type) {
    case 'about': return d.body || d.highlights?.length;
    case 'schedule': case 'speakers': case 'sponsors': case 'faqs': return d.items?.length;
    case 'gallery': return d.images?.length || d.videoUrl;
    default: return true;
  }
}

function Sections({ page, event, preview }) {
  return page.sections
    .filter((s) => s.enabled && (preview || hasContent(s)))
    .map((s) => {
      const R = RENDERERS[s.type];
      return (
        <section key={s.id} id={s.id} className="scroll-mt-6">
          <Title>{s.title || SECTION_TYPES[s.type].label}</Title>
          {hasContent(s) ? <R data={s.data} event={event} /> : <p className="lp-muted text-sm italic">This section is empty. Add content in the builder.</p>}
        </section>
      );
    });
}

function Meta({ event }) {
  const items = [
    ['🗓️', fmtDate(event.event_date)],
    ['🕒', `${fmtTime(event.start_time)} to ${fmtTime(event.end_time)}`],
    [event.mode === 'online' ? '🌐' : '📍', event.mode === 'online' ? 'Online' : event.venue],
  ];
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium">
      {items.map(([i, t]) => <li key={t} className="flex items-center gap-1.5"><span aria-hidden="true">{i}</span>{t}</li>)}
    </ul>
  );
}

/**
 * Renders a complete event landing page from its page config.
 * Shared by the public page and the in-builder preview, so what organizers see is what visitors get.
 */
export default function LandingPage({ bundle, page: pageOverride, preview = false, onRefresh }) {
  const { event, registration } = bundle;
  const page = pageOverride || event.page;
  const { theme, template } = page;
  const style = { '--lp-primary': theme.primary, '--lp-bg': theme.background, '--lp-text': theme.text, '--lp-font': `'${theme.font}'` };
  const headline = page.headline || event.name;
  const cta = (
    <a href="#register" className="lp-btn inline-block rounded-lg px-6 py-3 font-semibold shadow-lg transition hover:opacity-90">{page.ctaText || 'Register now'}</a>
  );

  const banner = event.banner_url;
  const cancelled = event.status === 'cancelled';
  const closedNote = !registration.open && !preview && !cancelled && (
    <p className="mt-3 text-sm font-medium opacity-90">{REASON_TEXT[registration.reason]}</p>
  );

  const hero =
    template === 'classic' ? (
      <header className="mx-auto max-w-4xl px-4 pt-8 text-center">
        {banner && <img src={banner} alt="" className="mb-8 aspect-[8/3] w-full rounded-2xl object-cover" />}
        {event.logo_url && <img src={event.logo_url} alt="" className="mx-auto mb-4 h-16 w-16 rounded-xl object-cover" />}
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl">{headline}</h1>
        {page.subheadline && <p className="lp-muted mx-auto mt-3 max-w-2xl text-lg">{page.subheadline}</p>}
        <div className="mt-5 flex justify-center"><Meta event={event} /></div>
        <div className="mt-6">{!cancelled && cta}{closedNote}</div>
      </header>
    ) : (
      <header className="relative isolate overflow-hidden text-white" style={{ background: banner ? undefined : `linear-gradient(135deg, ${theme.primary}, #111827)` }}>
        {banner && <img src={banner} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover" />}
        <div className="absolute inset-0 -z-10 bg-black/55" />
        <div className="mx-auto max-w-6xl px-4 py-16 sm:py-24">
          {event.logo_url && <img src={event.logo_url} alt="" className="mb-5 h-14 w-14 rounded-xl object-cover" />}
          <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-medium uppercase tracking-wide">{event.category}</span>
          <h1 className="mt-4 max-w-3xl text-3xl font-extrabold tracking-tight sm:text-5xl">{headline}</h1>
          {page.subheadline && <p className="mt-3 max-w-2xl text-lg text-white/85">{page.subheadline}</p>}
          <div className="mt-5"><Meta event={event} /></div>
          <div className="mt-7">{!cancelled && cta}{closedNote}</div>
        </div>
      </header>
    );

  const sections = <div className="space-y-12"><Sections page={page} event={event} preview={preview} /></div>;
  const form = cancelled ? (
    <div className="rounded-xl bg-white p-6 text-center text-slate-900"><p className="text-3xl">🚫</p><p className="mt-2 font-semibold">This event has been cancelled</p></div>
  ) : (
    <RegistrationForm bundle={bundle} preview={preview} onRefresh={onRefresh} />
  );

  return (
    <div className="lp min-h-full" style={style}>
      {cancelled && <div className="bg-red-600 px-4 py-2 text-center text-sm font-medium text-white">This event has been cancelled.</div>}
      {hero}
      {template === 'classic' ? (
        <main className="mx-auto max-w-3xl space-y-12 px-4 py-12">
          {sections}
          <div id="register" className="scroll-mt-6 rounded-2xl p-1" style={{ background: theme.primary }}>{form}</div>
        </main>
      ) : (
        <main className="mx-auto grid max-w-6xl gap-10 px-4 py-12 lg:grid-cols-[1fr_380px]">
          {sections}
          <aside id="register" className="scroll-mt-6 lg:sticky lg:top-6 lg:self-start">{form}</aside>
        </main>
      )}
      <footer className="lp-muted border-t py-6 text-center text-xs" style={{ borderColor: 'color-mix(in srgb, var(--lp-text) 12%, transparent)' }}>
        {event.organizer_name} · Powered by Eventify
      </footer>
    </div>
  );
}
