import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { api } from '../../api.js';
import { Button, Card, ErrorBox, Input } from '../../components/ui.jsx';
import { useDocumentTitle, useFetch } from '../../lib/hooks.js';

export default function AdminLogin() {
  useDocumentTitle('Admin login');
  const navigate = useNavigate();
  const me = useFetch('/api/admin/auth/me');
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (me.data?.admin) return <Navigate to="/admin" replace />;

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.post('/api/admin/auth/login', form);
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-900 px-4">
      <Card className="w-full max-w-sm p-7">
        <h1 className="text-xl font-bold">Admin sign in</h1>
        <p className="mt-1 text-sm text-slate-500">Platform administrators only.</p>
        <form onSubmit={submit} className="mt-6 space-y-4">
          <ErrorBox message={error} />
          <Input label="Email" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <Input label="Password" type="password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          <Button type="submit" loading={busy} className="w-full">Sign in</Button>
        </form>
      </Card>
    </div>
  );
}
