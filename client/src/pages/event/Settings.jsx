import { useState } from 'react';
import { api } from '../../api.js';
import { BasicsSection, fromEvent, OrganizerSection, toPayload, validateEvent, WhenWhereSection } from '../../components/EventDetailsForm.jsx';
import { Button, Card, ErrorBox, useToast } from '../../components/ui.jsx';
import { useEvent } from './EventLayout.jsx';

export default function Settings() {
  const { bundle, setBundle } = useEvent();
  const toast = useToast();
  const [values, setValues] = useState(() => fromEvent(bundle.event));
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k, v) => {
    setValues((s) => ({ ...s, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };

  async function save(e) {
    e.preventDefault();
    const errs = validateEvent(values);
    setErrors(errs);
    if (Object.keys(errs).length) return setError('Please fix the highlighted fields.');
    setBusy(true);
    setError('');
    try {
      const { event } = await api.put(`/api/events/${bundle.event.id}`, toPayload(values));
      setBundle((b) => ({ ...b, event }));
      toast.success('Event details saved');
    } catch (err) {
      setError(err.message);
      setErrors(err.details || {});
    } finally {
      setBusy(false);
    }
  }

  const props = { values, errors, set };
  return (
    <form onSubmit={save} className="mx-auto max-w-3xl space-y-6" noValidate>
      <ErrorBox message={error} />
      <Card className="p-5 sm:p-6"><h2 className="mb-4 font-semibold">Basics</h2><BasicsSection {...props} /></Card>
      <Card className="p-5 sm:p-6"><h2 className="mb-4 font-semibold">Date & place</h2><WhenWhereSection {...props} /></Card>
      <Card className="p-5 sm:p-6"><h2 className="mb-4 font-semibold">Organizer & media</h2><OrganizerSection {...props} /></Card>
      <div className="sticky bottom-0 -mx-4 flex justify-end border-t border-slate-200 bg-white/90 px-4 py-3 backdrop-blur">
        <Button type="submit" loading={busy}>Save changes</Button>
      </div>
    </form>
  );
}
