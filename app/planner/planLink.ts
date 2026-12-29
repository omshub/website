import { courses, type Plan } from './_lib';
import { parseBrowserPlan } from './_lib/plan';

const legacy = '#plan=v1.';
const scheduled = '#plan=v2.';
const targeted = '#plan=v3.';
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
  let prefix = legacy;
  if (study) {
    const { start, pace, breaks, targets } = study;
    prefix = `${targets ? targeted : scheduled}${start}.${pace}.${breaks.length}.${breaks.join(',')}.`;
    if (targets) {
      const entries = Object.entries(targets);
      prefix += `${entries.length}.${entries.map(([term, load]) => `${term}~${load}`).join(',')}.`;
    }
  }
  const hash = `${prefix}${[program, track, rows.length, ...rows].join('.')}`;
  return hash.length <= maxLength ? { hash, snapshot } : null;
}

export function readPlanLink(hash: string): Plan | null {
  if (hash.length > maxLength) return null;
  const prefix = [legacy, scheduled, targeted].find((value) =>
    hash.startsWith(value),
  );
  if (!prefix) return null;
  const parts = hash.slice(prefix.length).split('.');
  let settings = {};
  if (prefix !== legacy) {
    const [start, pace, count, list] = parts.splice(0, 4);
    const breaks = list ? list.split(',') : [];
    if (!/^[123]$/.test(pace) || String(breaks.length) !== count) return null;
    const study = { start, pace: Number(pace), breaks };
    if (prefix === targeted) {
      const [size, encoded] = parts.splice(0, 2);
      if (!encoded) return null;
      const targets: Record<string, number> = {};
      for (const pair of encoded.split(',')) {
        if (!/^\d{6}~[123]$/.test(pair)) return null;
        const term = pair.slice(0, 6);
        if (Object.hasOwn(targets, term)) return null;
        targets[term] = Number(pair[7]);
      }
      if (String(Object.keys(targets).length) !== size) return null;
      settings = { study: { ...study, targets } };
    } else settings = { study };
  }
  const [program, track, count, ...rows] = parts;
  // A truncated link must not silently import just the first few semesters.
  if (
    (prefix === legacy && !rows.length) ||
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
