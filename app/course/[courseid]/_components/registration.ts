import {
  formatPublishedTimestamp,
  getLatestPublishedTimestamp,
  getPublishedTermsIndex,
  getRegistrationWindows,
  getTermSnapshot,
  type PublishedTermsResult,
  type TermSnapshot,
} from '@/lib/courseData';
import {
  getRegistrationFallbackTerm,
  getTermLabel,
} from '../../../schedule/_lib/semesters';

export interface RegistrationSection {
  crn: string;
  sectionNumber: string;
  enrolled: number;
  capacity: number;
  seatsAvailable: number;
  waitCount?: number;
}

export interface RegistrationNotice {
  kind: 'stale-index' | 'fallback';
  message: string;
}

export interface RegistrationDiscovery {
  snapshot: TermSnapshot;
  terms: { value: string; label: string }[];
  notice?: RegistrationNotice;
}

export function getCourseRegistrationSections(
  snapshot: TermSnapshot,
  courseId: string,
): RegistrationSection[] {
  // Special topics have their own complete key, e.g. CS-8803-O08. Never match a prefix or alias.
  const entry = snapshot.courses[courseId];
  if (entry === undefined) return [];
  if (
    !entry ||
    typeof entry !== 'object' ||
    !('courseId' in entry) ||
    entry.courseId !== courseId ||
    !('sections' in entry) ||
    !Array.isArray(entry.sections) ||
    entry.sections.some(
      (section) =>
        !section ||
        typeof section.crn !== 'string' ||
        !/^\d{5}$/.test(section.crn) ||
        typeof section.sectionNumber !== 'string' ||
        !section.sectionNumber ||
        ![section.enrolled, section.capacity, section.seatsAvailable].every(
          Number.isFinite,
        ),
    )
  )
    throw new Error('Invalid course registration data');
  return entry.sections;
}

function throwIfAborted(signal: AbortSignal): void {
  if (!signal.aborted) return;
  const error = new Error('The operation was aborted.');
  error.name = 'AbortError';
  throw error;
}

export async function discoverRegistration(
  signal: AbortSignal,
  now = new Date(),
): Promise<RegistrationDiscovery> {
  let indexResult: PublishedTermsResult | null = null;
  let indexError: string | null = null;

  try {
    indexResult = await getPublishedTermsIndex();
  } catch (error) {
    throwIfAborted(signal);
    indexError = error instanceof Error ? error.message : 'Unknown error';
  }
  throwIfAborted(signal);

  let term: string;
  let terms: { value: string; label: string }[];
  let notice: RegistrationNotice | undefined;

  if (indexResult) {
    terms = indexResult.index.terms.map((entry) => ({
      value: entry.term,
      label: getTermLabel(entry.term),
    }));
    if (indexResult.index.terms.length === 0) {
      throw new Error('No published registration data');
    }
    if (indexResult.status === 'stale') {
      const latest = formatPublishedTimestamp(
        getLatestPublishedTimestamp(indexResult.index),
      );
      notice = {
        kind: 'stale-index',
        message: latest
          ? `Saved term list; newest published data ${latest}.`
          : 'Saved term list; newest published timestamp unavailable.',
      };
    }
    term = indexResult.index.terms[0].term;
  } else {
    const calendar = await getRegistrationWindows();
    throwIfAborted(signal);
    term = getRegistrationFallbackTerm(calendar, now);
    terms = [{ value: term, label: getTermLabel(term) }];
    notice = {
      kind: 'fallback',
      message: `Term list unavailable (${indexError}); using the current registration term ${getTermLabel(term)}.`,
    };
  }

  const snapshot = await getTermSnapshot(term, { signal });
  throwIfAborted(signal);
  if (!snapshot) {
    throw new Error(
      indexResult
        ? `Registration data unavailable for ${getTermLabel(term)}`
        : `Registration data unavailable for the fallback term ${getTermLabel(term)}`,
    );
  }

  return { snapshot, terms, notice };
}
