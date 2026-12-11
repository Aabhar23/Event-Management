import { lazy, Suspense } from 'react';
import { Link, Navigate, Route, Routes } from 'react-router-dom';
import { RequireAuth } from './auth.jsx';
import { PageLoader } from './components/ui.jsx';
import OrgLayout from './components/OrgLayout.jsx';
import Home from './pages/Home.jsx';
import { Login, Signup } from './pages/AuthPages.jsx';
import PublicEvent from './pages/PublicEvent.jsx';
import Confirmation from './pages/Confirmation.jsx';
import Dashboard from './pages/Dashboard.jsx';
import EventsList from './pages/EventsList.jsx';
import EventWizard from './pages/EventWizard.jsx';

// Heavier / less-visited screens are code-split.
const EventLayout = lazy(() => import('./pages/event/EventLayout.jsx'));
const Overview = lazy(() => import('./pages/event/Overview.jsx'));
const Settings = lazy(() => import('./pages/event/Settings.jsx'));
const PageBuilder = lazy(() => import('./pages/event/PageBuilder.jsx'));
const FormBuilder = lazy(() => import('./pages/event/FormBuilder.jsx'));
const Tickets = lazy(() => import('./pages/event/Tickets.jsx'));
const Participants = lazy(() => import('./pages/event/Participants.jsx'));
const AdminLogin = lazy(() => import('./pages/admin/AdminLogin.jsx'));
const AdminPanel = lazy(() => import('./pages/admin/AdminPanel.jsx'));

function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 p-6 text-center">
      <p className="text-5xl">🧭</p>
      <h1 className="text-xl font-semibold">Page not found</h1>
      <Link to="/" className="text-sm font-medium text-brand-600 hover:underline">Go home</Link>
    </div>
  );
}

export default function App() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/event/:slug" element={<PublicEvent />} />
        <Route path="/registration/:code" element={<Confirmation />} />

        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin" element={<AdminPanel />} />

        <Route path="/app" element={<RequireAuth><OrgLayout /></RequireAuth>}>
          <Route index element={<Dashboard />} />
          <Route path="events" element={<EventsList />} />
          <Route path="events/new" element={<EventWizard />} />
          <Route path="events/:id" element={<EventLayout />}>
            <Route index element={<Overview />} />
            <Route path="settings" element={<Settings />} />
            <Route path="page" element={<PageBuilder />} />
            <Route path="form" element={<FormBuilder />} />
            <Route path="tickets" element={<Tickets />} />
            <Route path="participants" element={<Participants />} />
          </Route>
        </Route>

        <Route path="/dashboard" element={<Navigate to="/app" replace />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}
