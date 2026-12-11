import { Link } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { Logo } from '../components/OrgLayout.jsx';
import { useDocumentTitle } from '../lib/hooks.js';

const FEATURES = [
  ['🎨', 'No-code landing pages', 'Build a beautiful event page with sections, colours and fonts. Preview before you publish.'],
  ['📝', 'Custom registration forms', 'Collect exactly what you need with 9 field types and built-in validation.'],
  ['🎟️', 'Tickets & capacity', 'Multiple ticket categories, seat limits and automatic registration cut-off.'],
  ['📊', 'Live dashboard', 'Search, filter and export participants. Watch registrations come in.'],
];

export default function Home() {
  const { org } = useAuth();
  useDocumentTitle('Create events and collect registrations');
  return (
    <div className="min-h-screen bg-white">
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Logo />
        <div className="flex items-center gap-2">
          {org ? (
            <Link to="/app" className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">Dashboard</Link>
          ) : (
            <>
              <Link to="/login" className="rounded-lg px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">Log in</Link>
              <Link to="/signup" className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">Sign up</Link>
            </>
          )}
        </div>
      </header>
      <section className="mx-auto max-w-4xl px-4 py-16 text-center sm:py-24">
        <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-6xl">
          Run your event. <span className="text-brand-600">Fill every seat.</span>
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-slate-600">
          Create an event, design its public page, collect free registrations and manage participants, all in one place.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to={org ? '/app/events/new' : '/signup'} className="rounded-lg bg-brand-600 px-6 py-3 font-medium text-white shadow hover:bg-brand-700">Create your first event</Link>
          {!org && <Link to="/login" className="rounded-lg border border-slate-300 px-6 py-3 font-medium text-slate-700 hover:bg-slate-50">Log in</Link>}
        </div>
      </section>
      <section className="mx-auto grid max-w-6xl gap-4 px-4 pb-20 sm:grid-cols-2 lg:grid-cols-4">
        {FEATURES.map(([icon, title, text]) => (
          <div key={title} className="rounded-xl border border-slate-200 p-5">
            <div className="text-2xl">{icon}</div>
            <h3 className="mt-3 font-semibold text-slate-900">{title}</h3>
            <p className="mt-1 text-sm text-slate-600">{text}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
