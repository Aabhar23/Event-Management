import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { Logo } from '../components/OrgLayout.jsx';
import { Button, Card, ErrorBox, Input, Textarea } from '../components/ui.jsx';
import { useDocumentTitle } from '../lib/hooks.js';
import { EMAIL_RE, PHONE_RE } from '../lib/format.js';

function Shell({ title, subtitle, children, footer }) {
  return (
    <div className="flex min-h-screen flex-col items-center bg-slate-50 px-4 py-10">
      <Logo />
      <Card className="mt-8 w-full max-w-md p-6 sm:p-8">
        <h1 className="text-xl font-bold text-slate-900">{title}</h1>
        <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
        <div className="mt-6">{children}</div>
      </Card>
      <p className="mt-6 text-sm text-slate-600">{footer}</p>
    </div>
  );
}

export function Login() {
  useDocumentTitle('Log in');
  const { org, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (org) return <Navigate to={location.state?.from || '/app'} replace />;

  async function submit(e) {
    e.preventDefault();
    const errs = {};
    if (!EMAIL_RE.test(form.email.trim())) errs.email = 'Enter a valid email address';
    if (!form.password) errs.password = 'Enter your password';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    setError('');
    try {
      await login(form.email.trim(), form.password);
      navigate(location.state?.from || '/app', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Shell title="Welcome back" subtitle="Log in to manage your events." footer={<>New here? <Link to="/signup" className="font-medium text-brand-600 hover:underline">Create an organization</Link></>}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <ErrorBox message={error} />
        <Input label="Email" type="email" autoComplete="email" value={form.email} error={errors.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <Input label="Password" type="password" autoComplete="current-password" value={form.password} error={errors.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        <Button type="submit" loading={busy} className="w-full">Log in</Button>
      </form>
    </Shell>
  );
}

export function Signup() {
  useDocumentTitle('Create your organization');
  const { org, register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', confirm: '', description: '' });
  const [logo, setLogo] = useState(null);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (org) return <Navigate to="/app" replace />;
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  function validate() {
    const e = {};
    if (form.name.trim().length < 2) e.name = 'Organization name is required (min 2 characters)';
    if (!EMAIL_RE.test(form.email.trim())) e.email = 'Enter a valid email address';
    if (!PHONE_RE.test(form.phone.trim())) e.phone = 'Enter a valid phone number';
    if (form.password.length < 8) e.password = 'Password must be at least 8 characters';
    else if (!/[A-Za-z]/.test(form.password) || !/[0-9]/.test(form.password)) e.password = 'Use letters and numbers';
    if (form.confirm !== form.password) e.confirm = 'Passwords do not match';
    return e;
  }

  async function submit(ev) {
    ev.preventDefault();
    const errs = validate();
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const fd = new FormData();
    for (const k of ['name', 'email', 'phone', 'password', 'description']) fd.append(k, form[k].trim ? form[k].trim() : form[k]);
    if (logo) fd.append('logo', logo);
    setBusy(true);
    setError('');
    try {
      await register(fd);
      navigate('/app', { replace: true });
    } catch (err) {
      setErrors(err.details || {});
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function pickLogo(e) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(f.type)) return setErrors({ ...errors, logo: 'Use a PNG, JPG, WEBP or GIF image' });
    if (f.size > 5 * 1024 * 1024) return setErrors({ ...errors, logo: 'Logo must be under 5 MB' });
    setErrors({ ...errors, logo: undefined });
    setLogo(f);
  }

  return (
    <Shell title="Create your organization" subtitle="Start hosting events in minutes." footer={<>Already registered? <Link to="/login" className="font-medium text-brand-600 hover:underline">Log in</Link></>}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <ErrorBox message={error} />
        <Input label="Organization name" required value={form.name} error={errors.name} onChange={set('name')} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Email" type="email" required autoComplete="email" value={form.email} error={errors.email} onChange={set('email')} />
          <Input label="Phone" type="tel" required autoComplete="tel" value={form.phone} error={errors.phone} onChange={set('phone')} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Password" type="password" required autoComplete="new-password" hint="8+ characters, letters and numbers" value={form.password} error={errors.password} onChange={set('password')} />
          <Input label="Confirm password" type="password" required autoComplete="new-password" value={form.confirm} error={errors.confirm} onChange={set('confirm')} />
        </div>
        <Textarea label="Description" rows={3} value={form.description} error={errors.description} onChange={set('description')} hint="Optional. Tell people about your organization." />
        <div>
          <p className="mb-1.5 text-sm font-medium text-slate-700">Logo <span className="font-normal text-slate-400">(optional)</span></p>
          <div className="flex items-center gap-3">
            {logo && <img src={URL.createObjectURL(logo)} alt="Logo preview" className="h-12 w-12 rounded-lg object-cover" />}
            <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={pickLogo} className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-brand-700" />
          </div>
          {errors.logo && <p className="mt-1 text-xs text-red-600">{errors.logo}</p>}
        </div>
        <Button type="submit" loading={busy} className="w-full">Create account</Button>
      </form>
    </Shell>
  );
}
