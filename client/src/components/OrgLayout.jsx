import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { Avatar, Button, cx } from './ui.jsx';

export function Logo({ to = '/' }) {
  return (
    <Link to={to} className="flex items-center gap-2 text-lg font-bold text-slate-900">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">E</span>
      Eventify
    </Link>
  );
}

const navClass = ({ isActive }) =>
  cx('rounded-lg px-3 py-2 text-sm font-medium transition', isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100');

export default function OrgLayout() {
  const { org, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  async function onLogout() {
    await logout();
    navigate('/login');
  }

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
          <div className="flex items-center gap-6">
            <Logo to="/app" />
            <nav className="hidden items-center gap-1 sm:flex">
              <NavLink to="/app" end className={navClass}>Dashboard</NavLink>
              <NavLink to="/app/events" className={navClass}>Events</NavLink>
            </nav>
          </div>
          <div className="hidden items-center gap-3 sm:flex">
            <Button size="sm" onClick={() => navigate('/app/events/new')}>+ New event</Button>
            <div className="flex items-center gap-2 border-l border-slate-200 pl-3">
              <Avatar src={org.logo_url} name={org.name} size="h-8 w-8" />
              <span className="max-w-[10rem] truncate text-sm font-medium text-slate-700">{org.name}</span>
              <Button variant="ghost" size="sm" onClick={onLogout}>Log out</Button>
            </div>
          </div>
          <button className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 sm:hidden" aria-label="Menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d={open ? 'M6 6l12 12M18 6L6 18' : 'M4 7h16M4 12h16M4 17h16'} strokeLinecap="round" /></svg>
          </button>
        </div>
        {open && (
          <div className="space-y-1 border-t border-slate-200 bg-white px-4 py-3 sm:hidden" onClick={() => setOpen(false)}>
            <NavLink to="/app" end className={navClass}>Dashboard</NavLink>
            <NavLink to="/app/events" className={navClass}>Events</NavLink>
            <NavLink to="/app/events/new" className={navClass}>+ New event</NavLink>
            <button onClick={onLogout} className="block w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-red-600 hover:bg-red-50">Log out ({org.name})</button>
          </div>
        )}
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
        <Outlet />
      </main>
    </div>
  );
}
