import { courses, type Plan } from './_lib';
import { parseBrowserPlan } from './_lib/plan';

const legacy = '#plan=v1.';
const scheduled = '#plan=v2.';
const targeted = '#plan=v3.';
const summersOff = '#plan=v4.';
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
    const {
      start,
      pace,
      breaks,
      targets,
      skipSummers,
      openSummers = [],
    } = study;
    const version = skipSummers ? summersOff : targets ? targeted : scheduled;
    prefix = `${version}${start}.${pace}.${breaks.length}.${breaks.join(',')}.`;
    if (skipSummers)
      prefix += `${openSummers.length}.${openSummers.join(',')}.`;
    if (targets || skipSummers) {
      const entries = Object.entries(targets ?? {});
      prefix += `${entries.length}.${entries.map(([term, load]) => `${term}~${load}`).join(',')}.`;
    }
  }
  const hash = `${prefix}${[program, track, rows.length, ...rows].join('.')}`;
  return hash.length <= maxLength ? { hash, snapshot } : null;
}

export function readPlanLink(hash: string): Plan | null {
  if (hash.length > maxLength) return null;
  const prefix = [legacy, scheduled, targeted, summersOff].find((value) =>
    hash.startsWith(value),
  );
  if (!prefix) return null;
  const parts = hash.slice(prefix.length).split('.');
  let settings = {};
  if (prefix !== legacy) {
    const [start, pace, count, list] = parts.splice(0, 4);
    const breaks = list ? list.split(',') : [];
    if (!/^[123]$/.test(pace) || String(breaks.length) !== count) return null;
    const study: Record<string, unknown> = {
      start,
      pace: Number(pace),
      breaks,
    };
    if (prefix === summersOff) {
      const [size, exceptions] = parts.splice(0, 2);
      const open = exceptions ? exceptions.split(',') : [];
      if (String(open.length) !== size) return null;
      study.skipSummers = true;
      if (open.length) study.openSummers = open;
    }
    if (prefix === targeted || prefix === summersOff) {
      const [size, encoded] = parts.splice(0, 2);
      const pairs = encoded ? encoded.split(',') : [];
      if (
        String(pairs.length) !== size ||
        (prefix === targeted && !pairs.length)
      )
        return null;
      const targets: Record<string, number> = {};
      for (const pair of pairs) {
        if (!/^\d{6}~[123]$/.test(pair)) return null;
        const term = pair.slice(0, 6);
        if (Object.hasOwn(targets, term)) return null;
        targets[term] = Number(pair[7]);
      }
      if (pairs.length) study.targets = targets;
    }
    settings = { study };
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
