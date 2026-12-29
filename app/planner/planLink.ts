import { courses, type Plan } from './_lib';
import { parseBrowserPlan } from './_lib/plan';

const legacy = '#plan=v1.';
const scheduled = '#plan=v2.';
const maxLength = 4096;

// Only these fields cross the link boundary, even if the saved plan grows.
export function shareSnapshot(plan: Plan) {
  const snapshot = parseBrowserPlan({
    ...(plan.study && { study: plan.study }),
    program: plan.program,
    track: plan.track,
    items: plan.items.map(({ term, courseId }) => ({
      term,
      courseId,
      completed: false,
    })),
  });
  if (!snapshot || (!snapshot.items.length && !snapshot.study)) return null;

  const { program, track, items } = snapshot;
  const ordered = [...items].sort((a, b) => a.term.localeCompare(b.term));
  const rows = ordered.map(({ term, courseId }) => `${term}~${courseId}`);
  const study = snapshot.study;
  const prefix = study
    ? `${scheduled}${study.start}.${study.pace}.${study.breaks.length}.${study.breaks.join(',')}.`
    : legacy;
  const hash = `${prefix}${[program, track, rows.length, ...rows].join('.')}`;
  return hash.length <= maxLength ? { hash, snapshot } : null;
}

export function readPlanLink(hash: string): Plan | null {
  if (hash.length > maxLength) return null;
  const hasStudy = hash.startsWith(scheduled);
  if (!hasStudy && !hash.startsWith(legacy)) return null;
  const parts = hash.slice((hasStudy ? scheduled : legacy).length).split('.');
  let settings = {};
  if (hasStudy) {
    const [start, pace, count, list] = parts.splice(0, 4);
    const breaks = list ? list.split(',') : [];
    if (!/^[123]$/.test(pace) || String(breaks.length) !== count) return null;
    settings = { study: { start, pace: Number(pace), breaks } };
  }
  const [program, track, count, ...rows] = parts;
  // A truncated link must not silently import just the first few semesters.
  if (
    (!hasStudy && !rows.length) ||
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
  return parseBrowserPlan({ program, track, items, ...settings });
}
