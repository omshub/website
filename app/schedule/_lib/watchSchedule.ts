import {
  getPublishedTermsIndex,
  getTermSnapshot,
  type PublishedTermsIndex,
  type TermSnapshot,
} from '@/lib/courseData';

const MINUTE = 60_000;

interface ScheduleWatch {
  snapshot: TermSnapshot;
  currentOrUpcoming: boolean;
  onFresh: (index: PublishedTermsIndex, next: TermSnapshot | null) => void;
  onStale: () => void;
}

export function watchSchedule({
  snapshot,
  currentOrUpcoming,
  onFresh,
  onStale,
}: ScheduleWatch) {
  const interval = (currentOrUpcoming ? 5 : 15) * MINUTE;
  const { term, lastUpdated } = snapshot;
  const displayed = lastUpdated ? Date.parse(lastUpdated) : -Infinity;
  let newest = displayed;
  let lastAttempt = Date.now();
  let delay = interval;
  let timer: number;
  let pending: AbortController | null = null;

  function pause() {
    clearTimeout(timer);
    pending?.abort();
    pending = null;
  }

  function schedule(wait: number) {
    if (document.hidden) return pause();
    clearTimeout(timer);
    if (!pending) timer = window.setTimeout(check, wait);
  }

  // Connectivity events are hints. A reachable site can have navigator.onLine=false.
  function disconnect() {
    pause();
    schedule(delay);
  }

  function failed() {
    delay = Math.min(delay * 2, 30 * MINUTE);
    onStale();
  }

  function resume() {
    schedule(Math.max(0, lastAttempt + MINUTE - Date.now()));
  }

  async function check() {
    if (document.hidden) return;
    lastAttempt = Date.now();
    pending = new AbortController();
    const { signal } = pending;
    try {
      const result = await getPublishedTermsIndex();
      if (signal.aborted) return;
      if (result.status !== 'fresh') return failed();
      const entry = result.index.terms.find((item) => item.term === term);
      if (!entry) return onStale();
      const revision = Date.parse(entry.lastUpdated);
      if (revision < newest) return onStale();
      newest = revision;
      if (newest === displayed) {
        delay = interval;
        return onFresh(result.index, null);
      }

      // Index and snapshot have independent caches. Never install a mixed revision.
      const next = await getTermSnapshot(term, {
        signal: AbortSignal.any([signal, AbortSignal.timeout(12_000)]),
      });
      if (signal.aborted) return;
      if (next?.lastUpdated !== entry.lastUpdated) return onStale();
      delay = interval;
      onFresh(result.index, next);
    } catch {
      if (!signal.aborted) failed();
    } finally {
      if (!signal.aborted) {
        pending = null;
        schedule(delay);
      }
    }
  }

  schedule(interval);
  document.addEventListener('visibilitychange', resume);
  window.addEventListener('focus', resume);
  window.addEventListener('online', resume);
  window.addEventListener('offline', disconnect);
  return () => {
    pause();
    document.removeEventListener('visibilitychange', resume);
    window.removeEventListener('focus', resume);
    window.removeEventListener('online', resume);
    window.removeEventListener('offline', disconnect);
  };
}
