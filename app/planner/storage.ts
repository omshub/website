import { courses, programs, type Plan, type ProgramId } from './_lib';
import { parseBrowserPlan, recoverPlan } from './_lib/plan';

export const guestKey = 'omshub.planner.v1';
export const catalog = Object.fromEntries(
  courses.map((course) => [course.id, course]),
);

type Notebook = {
  active: ProgramId;
  plans: Record<ProgramId, Plan>;
  copies?: Plan[];
  copy?: number;
};
export type Session = {
  book: Notebook;
  original: string | null;
  status: 'ready' | 'tab' | 'unavailable' | 'damaged' | 'changed';
};

function empty(program: ProgramId): Plan {
  return { program, track: programs[program].tracks[0].id, items: [] };
}

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function json(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function restore(original: string | null): Session {
  const book: Notebook = {
    active: 'cs',
    plans: { cs: empty('cs'), a: empty('a'), cy: empty('cy') },
  };
  if (original === null) return { book, original, status: 'ready' };
  const damaged: Session = { book, original, status: 'damaged' };
  const data = json(original);
  if (!record(data) || !record(data.plans)) return damaged;
  let valid = true;
  for (const { program } of Object.values(book.plans)) {
    if (data.active === program) book.active = program;
    const recovered = recoverPlan(data.plans[program], program);
    if (!recovered.valid) valid = false;
    book.plans[program] = recovered.plan;
  }
  if ('copies' in data) {
    if (!Array.isArray(data.copies)) return damaged;
    book.copies = [];
    for (const value of data.copies) {
      const plan = parseBrowserPlan(value);
      if (plan) book.copies.push(plan);
      else valid = false;
    }
  }
  if ('copy' in data) {
    const { copy } = data;
    if (
      typeof copy !== 'number' ||
      !Number.isInteger(copy) ||
      !book.copies?.[copy]
    )
      return damaged;
    book.copy = copy;
  }
  return valid && book.active === data.active
    ? { book, original, status: 'ready' }
    : damaged;
}

export function currentPlan({ plans, active, copy, copies }: Notebook) {
  return (copy !== undefined && copies?.[copy]) || plans[active];
}

export function editPlan(book: Notebook, plan: Plan): Notebook {
  if (book.copy !== undefined && book.copies) {
    const copies = book.copies.slice();
    copies[book.copy] = plan;
    return { ...book, copies };
  }
  return {
    ...book,
    active: plan.program,
    plans: { ...book.plans, [plan.program]: plan },
  };
}

export function addCopy(book: Notebook, plan: Plan): Notebook {
  const copies = [...(book.copies ?? []), plan];
  return { ...book, copies, copy: copies.length - 1 };
}

export function openSession(): Session {
  let local: Session;
  try {
    local = restore(window.localStorage.getItem(guestKey));
  } catch {
    local = { ...restore(null), status: 'unavailable' };
  }
  let raw;
  try {
    raw = window.sessionStorage.getItem(guestKey);
  } catch {
    return local;
  }
  if (!raw) return local;
  const backup = json(raw);
  if (
    !record(backup) ||
    typeof backup.draft !== 'string' ||
    !(backup.original === null || typeof backup.original === 'string')
  ) {
    return { ...local, status: 'damaged' };
  }
  if (backup.draft === local.original) return local;
  const tab = restore(backup.draft);
  const changed =
    local.status !== 'unavailable' && local.original !== backup.original;
  return {
    book: tab.book,
    original: backup.original,
    status: tab.status === 'damaged' ? 'damaged' : changed ? 'changed' : 'tab',
  };
}

export function save(session: Session, book: Notebook): Session {
  if (session.status === 'damaged') return { ...session, book };
  const draft = JSON.stringify(book);
  try {
    const current = window.localStorage.getItem(guestKey);
    if (current !== session.original && current !== draft) {
      return { ...session, book, status: 'changed' };
    }
    window.localStorage.setItem(guestKey, draft);
  } catch {
    try {
      const backup = JSON.stringify({ draft, original: session.original });
      window.sessionStorage.setItem(guestKey, backup);
      if (window.sessionStorage.getItem(guestKey) !== backup) {
        return { ...session, book, status: 'unavailable' };
      }
      return { ...session, book, status: 'tab' };
    } catch {
      return { ...session, book, status: 'unavailable' };
    }
  }
  try {
    window.sessionStorage.removeItem(guestKey);
  } catch {
    // Local storage can work even when the tab store is blocked.
  }
  return { book, original: draft, status: 'ready' };
}

export function reopenLocal(): Session {
  const latest = restore(window.localStorage.getItem(guestKey));
  window.sessionStorage.removeItem(guestKey);
  return latest;
}
