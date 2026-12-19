import { useCallback, useEffect, useRef, useState } from 'react';
import { LIVE, hasSession } from '../lib/api';

/**
 * Loads real data when the app is connected to the backends and the user is signed in.
 * Returns { live, data, loading, error, reload }. When `live` is false, screens keep
 * showing their demo data.
 */
export function useLive(loader, deps = [], { needsSession = true } = {}) {
  const live = LIVE && (!needsSession || hasSession());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(live);
  const [error, setError] = useState(null);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;

  const reload = useCallback(async () => {
    if (!live) return;
    setLoading(true);
    setError(null);
    try {
      setData(await loaderRef.current());
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, ...deps]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { live, data, loading, error, reload };
}
