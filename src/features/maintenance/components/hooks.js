import { useCallback, useEffect, useRef, useState } from 'react';
import { errText } from './format.js';

/** Error banner + success toast state shared by every maintenance page. */
export function useFeedback() {
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);
  const fail = useCallback((e) => setError(typeof e === 'string' ? e : errText(e)), []);
  const ok = useCallback((msg) => { setError(''); setToast({ tone: 'ok', msg, id: Date.now() }); }, []);
  const clear = useCallback(() => setError(''), []);
  return { error, toast, fail, ok, clear, setError };
}

/** Runs `fn` every `ms` while the tab is visible. */
export function useAutoRefresh(fn, ms) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    if (!ms) return undefined;
    const t = setInterval(() => { if (!document.hidden) ref.current(); }, ms);
    return () => clearInterval(t);
  }, [ms]);
}

/** Wraps an async action with a busy flag and feedback. Returns the result or null on failure. */
export function useAction(feedback) {
  const [busy, setBusy] = useState(false);
  const run = useCallback(async (fn, success) => {
    setBusy(true);
    try {
      const result = await fn();
      if (success) feedback.ok(typeof success === 'function' ? success(result) : success);
      return result ?? true;
    } catch (e) {
      feedback.fail(e);
      return null;
    } finally {
      setBusy(false);
    }
  }, [feedback.ok, feedback.fail]); // eslint-disable-line react-hooks/exhaustive-deps
  return [run, busy];
}

export function useDebounced(value, ms = 250) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}
