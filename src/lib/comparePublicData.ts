import {
  buildComparePayload,
  parseCompareStats,
  type CompareStats,
} from './compareAggregation';
import {
  fetchCourseData,
  getCourseCatalog,
  getPublishedTermsIndex,
  getTermSnapshot,
} from './courseData';
import { parseCompareCatalog, type CompareCatalog } from './compareSelection';
import type { ComparePayload, CompareScheduleTerm } from './courseCompare';

export interface PublicCompareSources {
  catalog: CompareCatalog;
  stats: CompareStats;
  statsAvailable: boolean;
  schedule: CompareScheduleTerm | null;
  snapshot: unknown;
}

function abortError() {
  const error = new Error('The operation was aborted.');
  error.name = 'AbortError';
  return error;
}

function throwIfAborted(signal?: AbortSignal) {
  if (signal?.aborted) throw abortError();
}

async function loadStats(
  signal?: AbortSignal,
): Promise<Pick<PublicCompareSources, 'stats' | 'statsAvailable'>> {
  try {
    const response = await fetchCourseData(
      'static/course-stats.json',
      signal ? { signal } : undefined,
    );
    if (!response.ok) {
      return { stats: {}, statsAvailable: false };
    }
    const data: unknown = await response.json();
    throwIfAborted(signal);
    return { stats: parseCompareStats(data), statsAvailable: true };
  } catch (error) {
    if (signal?.aborted) throw error;
    return { stats: {}, statsAvailable: false };
  }
}

async function loadLatestSchedule(
  signal?: AbortSignal,
): Promise<Pick<PublicCompareSources, 'schedule' | 'snapshot'>> {
  try {
    const indexResult = await getPublishedTermsIndex();
    throwIfAborted(signal);
    if (indexResult.status !== 'fresh') {
      return { schedule: null, snapshot: null };
    }
    const latest = indexResult.index.terms[0];
    if (!latest) return { schedule: null, snapshot: null };
    const snapshot = await getTermSnapshot(
      latest.term,
      signal ? { signal } : {},
    );
    throwIfAborted(signal);
    if (!snapshot?.lastUpdated) return { schedule: null, snapshot: null };
    if (Date.parse(snapshot.lastUpdated) !== Date.parse(latest.lastUpdated)) {
      return { schedule: null, snapshot: null };
    }
    return {
      schedule: { term: latest.term, termName: latest.termName },
      snapshot,
    };
  } catch (error) {
    if (signal?.aborted) throw error;
    return { schedule: null, snapshot: null };
  }
}

/**
 * Load the public comparison inputs available to browser-data mode. Only the
 * public catalog, raw stats, published terms index, and latest term snapshot
 * are read. No review projection or per-course requests are made.
 */
export async function loadPublicCompareSources(
  signal?: AbortSignal,
): Promise<PublicCompareSources> {
  throwIfAborted(signal);
  const [catalogValue, stats, schedule] = await Promise.all([
    getCourseCatalog(),
    loadStats(signal),
    loadLatestSchedule(signal),
  ]);
  throwIfAborted(signal);
  const catalog = parseCompareCatalog(catalogValue);
  if (!catalog) throw new Error('Course catalog unavailable');
  return { catalog, ...stats, ...schedule };
}

/** Pure local aggregation for browser-data mode from already loaded inputs. */
export function buildPublicComparePayload(
  ids: readonly string[],
  sources: PublicCompareSources,
): ComparePayload {
  return buildComparePayload({
    ids,
    catalog: sources.catalog,
    stats: sources.stats,
    statsAvailable: sources.statsAvailable,
    reviewRows: [],
    reviewDataAvailable: false,
    logisticsAvailable: false,
    schedule: sources.schedule,
    snapshot: sources.snapshot,
  });
}
