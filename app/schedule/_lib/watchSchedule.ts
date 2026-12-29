import {
  getPublishedTermsIndex,
  getTermSnapshot,
  type PublishedTermsIndex,
  type TermSnapshot,
} from '@/lib/courseData';

const MINUTE = 60_000;

type Revision = Pick<TermSnapshot, 'term' | 'lastUpdated'>;

type ScheduleWatch = (
  | { followLatest: true; snapshot: Revision | null }
  | {
      followLatest?: false;
      snapshot: Revision;
      currentOrUpcoming: boolean;
      initialFilters?: HTMLElement | null;
    }
) & {
  onFresh: (
    index: PublishedTermsIndex,
    next: TermSnapshot | null,
    signal: AbortSignal,
  ) => void | Promise<void>;
  onStale: () => void;
};

export function watchSchedule(options: ScheduleWatch) {
  const { snapshot, onFresh, onStale } = options;
  const interval =
    (options.followLatest || options.currentOrUpcoming ? 5 : 15) * MINUTE;
  const filters = !options.followLatest && options.currentOrUpcoming
    ? options.initialFilters
    : null;
  const displayed = snapshot?.lastUpdated ? Date.parse(snapshot.lastUpdated) : -Infinity;
  let newestTerm = snapshot?.term ?? '';
  let newest = displayed;
  // A server-rendered snapshot has not been checked by this tab yet.
  let lastAttempt = filters ? -Infinity : Date.now();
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
      const entry = options.followLatest
        ? result.index.terms[0]
        : result.index.terms.find((item) => item.term === snapshot?.term);
      if (!entry || entry.term < newestTerm) return onStale();
      const revision = Date.parse(entry.lastUpdated);
      if (entry.term === newestTerm && revision < newest) return onStale();
      newestTerm = entry.term;
      newest = revision;

      let next = null;
      if (entry.term !== snapshot?.term || revision !== displayed) {
        // Index and snapshot have independent caches. Never install a mixed revision.
        next = await getTermSnapshot(entry.term, {
          signal: AbortSignal.any([signal, AbortSignal.timeout(12_000)]),
        });
        if (signal.aborted) return;
        if (!next?.lastUpdated || Date.parse(next.lastUpdated) !== revision)
          return onStale();
      }
      await onFresh(result.index, next, signal);
      delay = interval;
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
  filters?.addEventListener('focusin', resume, { once: true });
  document.addEventListener('visibilitychange', resume);
  window.addEventListener('focus', resume);
  window.addEventListener('online', resume);
  window.addEventListener('offline', disconnect);
  return () => {
    pause();
    filters?.removeEventListener('focusin', resume);
    document.removeEventListener('visibilitychange', resume);
    window.removeEventListener('focus', resume);
    window.removeEventListener('online', resume);
    window.removeEventListener('offline', disconnect);
  };
}
