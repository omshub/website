import { courses, type Plan } from './_lib';
import { parsePlan } from './_lib/plan';

const prefix = '#plan=v1.';
const maxLength = 4096;

// Only these fields cross the link boundary, even if the saved plan grows.
export function shareSnapshot(plan: Plan) {
  const snapshot = parsePlan({
    program: plan.program,
    track: plan.track,
    items: plan.items.map(({ term, courseId }) => ({
      term,
      courseId,
      completed: false,
    })),
  });
  if (!snapshot?.items.length) return null;

  const { program, track, items } = snapshot;
  const ordered = [...items].sort((a, b) => a.term.localeCompare(b.term));
  const rows = ordered.map(({ term, courseId }) => `${term}~${courseId}`);
  const hash = `${prefix}${program}.${track}.${rows.length}.${rows.join('.')}`;
  return hash.length <= maxLength ? { hash, snapshot } : null;
}

export function readPlanLink(hash: string): Plan | null {
  if (hash.length > maxLength || !hash.startsWith(prefix)) return null;
  const [program, track, count, ...rows] = hash.slice(prefix.length).split('.');
  // A truncated link must not silently import just the first few semesters.
  if (
    !rows.length ||
    rows.length > courses.length ||
    count !== String(rows.length)
  ) {
    return null;
  }
  const items = [];
  for (const row of rows) {
    const [term, courseId, extra] = row.split('~');
    if (extra !== undefined) return null;
    items.push({ term, courseId, completed: false });
  }
  return parsePlan({ program, track, items });
}
