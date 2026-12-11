import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { BasicsSection, EMPTY_EVENT, OrganizerSection, toPayload, validateEvent, WhenWhereSection } from '../components/EventDetailsForm.jsx';
import { Button, Card, cx, ErrorBox, useToast } from '../components/ui.jsx';
import { useAuth } from '../auth.jsx';
import { useDocumentTitle } from '../lib/hooks.js';

const STEPS = [
  { id: 'basics', title: 'Basics', desc: 'Name your event and tell people what it is.', Comp: BasicsSection },
  { id: 'when', title: 'Date & place', desc: 'When and where is it happening?', Comp: WhenWhereSection },
  { id: 'organizer', title: 'Organizer & media', desc: 'Who is hosting, and how can people reach you?', Comp: OrganizerSection },
];

const FIELD_STEP = {
  name: 0, category: 0, description: 0,
  event_date: 1, start_time: 1, end_time: 1, mode: 1, venue: 1,
  organizer_name: 2, contact_email: 2, contact_phone: 2, banner_url: 2, logo_url: 2, promo_video_url: 2,
};

export default function EventWizard() {
  useDocumentTitle('New event');
  const { org } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [step, setStep] = useState(0);
  const [values, setValues] = useState({ ...EMPTY_EVENT, organizer_name: org.name, contact_email: org.email, contact_phone: org.phone });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k, v) => {
    setValues((s) => ({ ...s, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };
  const { Comp, title, desc, id } = STEPS[step];
  const last = step === STEPS.length - 1;

  async function next() {
    const errs = validateEvent(values, [id]);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    if (!last) return setStep(step + 1);
    setBusy(true);
    setError('');
    try {
      const { event } = await api.post('/api/events', toPayload(values));
      toast.success('Event created. Now build your landing page.');
      navigate(`/app/events/${event.id}/page`, { replace: true });
    } catch (err) {
      setError(err.message);
      setErrors(err.details || {});
      // Jump back to the step that owns the first server-side error.
      const first = Object.keys(err.details || {})[0];
      if (first in FIELD_STEP) setStep(FIELD_STEP[first]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <Link to="/app/events" className="text-sm text-slate-500 hover:text-slate-700">&larr; Back to events</Link>
      <h1 className="mt-2 text-2xl font-bold">Create a new event</h1>
      <ol className="mt-5 flex items-center gap-2" aria-label="Progress">
        {STEPS.map((s, i) => (
          <li key={s.id} className="flex flex-1 items-center gap-2">
            <span className={cx('flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold', i <= step ? 'bg-brand-600 text-white' : 'bg-slate-200 text-slate-500')}>{i < step ? '✓' : i + 1}</span>
            <span className={cx('hidden text-sm sm:block', i === step ? 'font-medium text-slate-900' : 'text-slate-500')}>{s.title}</span>
            {i < STEPS.length - 1 && <span className="h-px flex-1 bg-slate-200" />}
          </li>
        ))}
      </ol>
      <Card className="mt-6 p-5 sm:p-7">
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="mb-5 text-sm text-slate-500">{desc}</p>
        <ErrorBox message={error} />
        <div className={error ? 'mt-4' : ''}>
          <Comp values={values} errors={errors} set={set} />
        </div>
        <div className="mt-7 flex justify-between">
          <Button variant="secondary" onClick={() => setStep(step - 1)} disabled={step === 0 || busy}>Back</Button>
          <Button onClick={next} loading={busy}>{last ? 'Create event' : 'Continue'}</Button>
        </div>
      </Card>
    </div>
  );
}
