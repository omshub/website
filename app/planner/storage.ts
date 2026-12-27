import {
  courses,
  programs,
  type Plan,
  type PlanItem,
  type ProgramId,
} from './_lib';

const key = 'omshub.planner.v1';
export const catalog = Object.fromEntries(
  courses.map((course) => [course.id, course]),
);

type Notebook = { active: ProgramId; plans: Record<ProgramId, Plan> };
export type Session = {
  book: Notebook;
  original: string | null;
  status: 'ready' | 'unavailable' | 'damaged' | 'changed';
};

function empty(program: ProgramId): Plan {
  return { program, track: programs[program].tracks[0].id, items: [] };
}

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function item(value: unknown): value is PlanItem {
  return (
    record(value) &&
    typeof value.courseId === 'string' &&
    Object.hasOwn(catalog, value.courseId) &&
    typeof value.term === 'string' &&
    /^20\d{2}(02|05|08)$/.test(value.term) &&
    typeof value.completed === 'boolean'
  );
}

function restore(raw: string | null): Session {
  const book: Notebook = {
    active: 'cs',
    plans: { cs: empty('cs'), a: empty('a'), cy: empty('cy') },
  };
  if (raw === null) return { book, original: null, status: 'ready' };
  const damaged: Session = { book, original: raw, status: 'damaged' };
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return damaged;
  }
  if (!record(data) || !record(data.plans)) return damaged;
  let valid = true;
  for (const plan of Object.values(book.plans)) {
    const { program } = plan;
    if (data.active === program) book.active = program;
    const saved = data.plans[program];
    if (!record(saved) || !Array.isArray(saved.items)) {
      valid = false;
      continue;
    }
    const track = programs[program].tracks.find(({ id }) => id === saved.track);
    if (!track || saved.program !== program) valid = false;
    const unique = new Map<string, PlanItem>();
    for (const entry of saved.items) {
      if (!item(entry)) {
        valid = false;
        continue;
      }
      const prior = unique.get(entry.courseId);
      if (prior) {
        valid = false;
        if (prior.completed || !entry.completed) continue;
      }
      const { courseId, term, completed } = entry;
      unique.set(courseId, { courseId, term, completed });
    }
    book.plans[program] = {
      program,
      track: track?.id ?? plan.track,
      items: Array.from(unique.values()),
    };
  }
  return valid && book.active === data.active
    ? { book, original: raw, status: 'ready' }
    : damaged;
}

export function openSession(): Session {
  try {
    return restore(window.localStorage.getItem(key));
  } catch {
    return { ...restore(null), status: 'unavailable' };
  }
}

export function save(session: Session, book: Notebook): Session {
  if (session.status === 'damaged') return { ...session, book };
  try {
    if (window.localStorage.getItem(key) !== session.original) {
      return { ...session, book, status: 'changed' };
    }
    const original = JSON.stringify(book);
    window.localStorage.setItem(key, original);
    return { book, original, status: 'ready' };
  } catch {
    return { ...session, book, status: 'unavailable' };
  }
}
