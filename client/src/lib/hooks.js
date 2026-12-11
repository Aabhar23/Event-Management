import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api.js';

/** GET a URL and track loading/error state. Pass null to skip. */
export function useFetch(url) {
  const [state, setState] = useState({ data: null, error: null, loading: !!url });
  const seq = useRef(0);

  const load = useCallback(async () => {
    if (!url) return;
    const id = ++seq.current;
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const data = await api.get(url);
      if (id === seq.current) setState({ data, error: null, loading: false });
    } catch (err) {
      if (id === seq.current) setState((s) => ({ ...s, error: err.message, status: err.status, loading: false }));
    }
  }, [url]);

  useEffect(() => {
    load();
  }, [load]);

  const setData = useCallback((updater) => setState((s) => ({ ...s, data: typeof updater === 'function' ? updater(s.data) : updater })), []);
  return { ...state, reload: load, setData };
}

export function useDebounced(value, ms = 350) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export function useDocumentTitle(title) {
  useEffect(() => {
    if (title) document.title = `${title} | Eventify`;
  }, [title]);
}
