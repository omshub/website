import { courses, programs, type Plan, type ProgramId } from './_lib';
import { recoverPlan } from './_lib/plan';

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
    const recovered = recoverPlan(data.plans[program], program);
    if (!recovered.valid) valid = false;
    book.plans[program] = recovered.plan;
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
