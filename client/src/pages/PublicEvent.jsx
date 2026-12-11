import { Link, useParams } from 'react-router-dom';
import { ErrorBox, PageLoader } from '../components/ui.jsx';
import LandingPage from '../components/LandingPage.jsx';
import { useDocumentTitle, useFetch } from '../lib/hooks.js';

export default function PublicEvent() {
  const { slug } = useParams();
  const { data, error, loading, status, reload } = useFetch(`/api/public/events/${encodeURIComponent(slug)}`);
  useDocumentTitle(data?.event.name);

  if (loading && !data) return <PageLoader label="Loading event..." />;
  if (!data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
        {status === 404 ? (
          <>
            <p className="text-5xl">🔎</p>
            <h1 className="text-xl font-semibold">This event is not available</h1>
            <p className="max-w-sm text-sm text-slate-500">The link may be wrong, or the organizer has unpublished the event.</p>
          </>
        ) : (
          <div className="w-full max-w-md"><ErrorBox message={error} onRetry={reload} /></div>
        )}
        <Link to="/" className="text-sm font-medium text-brand-600 hover:underline">Go to homepage</Link>
      </div>
    );
  }
  return <LandingPage bundle={data} onRefresh={reload} />;
}
