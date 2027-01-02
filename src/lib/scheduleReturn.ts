import type { Program } from '../../app/costs/pricing';

export const SCHEDULE_RETURN_STORAGE_KEY = 'omshub:schedule-return:v1';

export type ScheduleSortField =
  'courseId' | 'difficulty' | 'workload' | 'overall';

export interface ScheduleReturnState {
  term: string;
  program: Program;
  query: string;
  foundationalOnly: boolean;
  specialization: string | null;
  sortBy: ScheduleSortField | null;
  reverseSortDirection: boolean;
}

const TERM_PATTERN = /^\d{4}(02|05|08)$/;
const SORT_FIELDS: Record<string, true> = {
  courseId: true,
  difficulty: true,
  workload: true,
  overall: true,
};

export function parseScheduleReturnState(
  value: unknown,
): ScheduleReturnState | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return null;
  }
  const state = value as Record<string, unknown>;
  const term = state.term;
  const program = state.program === undefined ? 'cs' : state.program;
  const query = state.query;
  const foundationalOnly = state.foundationalOnly;
  const specialization = state.specialization;
  const sortBy = state.sortBy;
  const reverseSortDirection = state.reverseSortDirection;

  if (
    typeof term !== 'string' ||
    (program !== 'cs' && program !== 'a' && program !== 'cy') ||
    (term !== '' && !TERM_PATTERN.test(term)) ||
    typeof query !== 'string' ||
    query.length > 200 ||
    typeof foundationalOnly !== 'boolean' ||
    (specialization !== null && typeof specialization !== 'string') ||
    typeof reverseSortDirection !== 'boolean'
  ) {
    return null;
  }
  if (
    sortBy !== null &&
    (typeof sortBy !== 'string' || SORT_FIELDS[sortBy] !== true)
  ) {
    return null;
  }

  return {
    term,
    program,
    query,
    foundationalOnly: program === 'cs' && foundationalOnly,
    specialization,
    sortBy: sortBy as ScheduleSortField | null,
    reverseSortDirection,
  };
}

function getSessionStorage(): Storage | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.sessionStorage ?? null;
  } catch {
    return null;
  }
}

export function saveScheduleReturnState(state: ScheduleReturnState): void {
  const storage = getSessionStorage();
  if (!storage) return;
  try {
    storage.setItem(SCHEDULE_RETURN_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage can be unavailable in private or restricted browser contexts.
  }
}

export function takeScheduleReturnState(): ScheduleReturnState | null {
  const storage = getSessionStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(SCHEDULE_RETURN_STORAGE_KEY);
    storage.removeItem(SCHEDULE_RETURN_STORAGE_KEY);
    if (!raw) return null;
    return parseScheduleReturnState(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function hasScheduleReturnState(): boolean {
  const storage = getSessionStorage();
  if (!storage) return false;
  try {
    const raw = storage.getItem(SCHEDULE_RETURN_STORAGE_KEY);
    if (!raw) return false;
    return parseScheduleReturnState(JSON.parse(raw)) !== null;
  } catch {
    return false;
  }
}
