import { courses, formerIds } from './courses';
import { programs, type ProgramId } from './curriculum';
import type { Plan, PlanItem } from './index';

const ids = new Set(courses.map(({ id }) => id));
const fields = ['program', 'track', 'items', 'shortlist', 'target'];

function course(value: unknown) {
  if (typeof value !== 'string') return null;
  if (ids.has(value)) return value;
  return Object.hasOwn(formerIds, value) ? formerIds[value] : null;
}

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function parseItem(value: unknown): PlanItem | null {
  if (!record(value)) return null;
  const { term, completed } = value;
  const courseId = course(value.courseId);
  if (
    !courseId ||
    typeof term !== 'string' ||
    !/^20\d{2}(02|05|08)$/.test(term) ||
    typeof completed !== 'boolean' ||
    Object.keys(value).length !== 3
  )
    return null;
  return { courseId, term, completed };
}

// Only a damaged local notebook can use a partial result, after review.
export function recoverPlan(value: unknown, program: ProgramId) {
  const saved = record(value) ? value : {};
  const tracks = programs[program].tracks;
  const track = tracks.find(({ id }) => id === saved.track);
  let valid =
    saved.program === program &&
    !!track &&
    Array.isArray(saved.items) &&
    Object.keys(saved).every((key) => fields.includes(key));
  const items = new Map<string, PlanItem>();
  if (Array.isArray(saved.items)) {
    for (const entry of saved.items) {
      const item = parseItem(entry);
      if (!item) {
        valid = false;
        continue;
      }
      const prior = items.get(item.courseId);
      if (prior) {
        valid = false;
        if (prior.completed || !item.completed) continue;
      }
      items.set(item.courseId, item);
    }
  }
  const plan: Plan = {
    program,
    track: (track ?? tracks[0]).id,
    items: Array.from(items.values()),
  };
  if (Array.isArray(saved.shortlist)) {
    const shortlist = new Set<string>();
    for (const entry of saved.shortlist) {
      const id = course(entry);
      if (!id || items.has(id) || shortlist.has(id)) valid = false;
      else shortlist.add(id);
    }
    plan.shortlist = Array.from(shortlist);
  } else if ('shortlist' in saved) valid = false;
  if ('target' in saved) {
    const { target } = saved;
    if (
      typeof target === 'number' &&
      Number.isInteger(target) &&
      target >= 1 &&
      target <= 168
    ) {
      plan.target = target;
    } else valid = false;
  }
  return { plan, valid };
}

export function parsePlan(value: unknown): Plan | null {
  if (!record(value)) return null;
  const program = Object.values(programs).find(
    ({ id }) => id === value.program,
  );
  if (!program) return null;
  const { plan, valid } = recoverPlan(value, program.id);
  return valid ? plan : null;
}
