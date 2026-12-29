import { getProgress, type Plan, type Progress } from './index';

export type Study = {
  start: string;
  pace: 1 | 2 | 3;
  breaks: string[];
};

export const years = Array.from({ length: 100 }, (_, i) => String(2000 + i));
export const seasons = ['02', '05', '08'];
export const terms = years.flatMap((year) =>
  seasons.map((code) => year + code),
);

export function firstPlacement(plan: Plan) {
  return plan.items.reduce(
    (term, item) => (!term || item.term < term ? item.term : term),
    '',
  );
}

export function studySettings(plan: Plan, initial: string): Study {
  return (
    plan.study ?? {
      start: firstPlacement(plan) || initial,
      pace: 1,
      breaks: [],
    }
  );
}

export function toggleBreak(plan: Plan, study: Study, term: string): Plan {
  if (!terms.includes(term) || plan.items.some((item) => item.term === term))
    return plan;
  const breaks = study.breaks.includes(term)
    ? study.breaks.filter((value) => value !== term)
    : [...study.breaks, term].sort();
  return { ...plan, study: { ...study, breaks } };
}

function countSlots(progress: Progress) {
  return progress.decisions.reduce(
    (count, decision) => count + decision.matched.length,
    0,
  );
}

// A later completion can displace a planned match without adding any coverage.
function coveredThrough(plan: Plan, count: number, occupied: string[]) {
  if (!count) return '';
  if (count === plan.items.length) return occupied[occupied.length - 1];
  let lo = 0;
  let hi = occupied.length - 1;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    const items = plan.items.filter((item) => item.term <= occupied[mid]);
    if (countSlots(getProgress({ ...plan, items })) === count) hi = mid;
    else lo = mid + 1;
  }
  return occupied[lo];
}

export function project(
  plan: Plan,
  progress: Progress,
  study: Study,
  current: string,
) {
  const { start, pace, breaks } = study;
  const { decisions } = progress;
  const total = decisions.reduce((n, d) => n + d.required, 0);
  const completed = decisions.reduce((n, d) => n + d.completed.length, 0);
  const matched = countSlots(progress);
  const remaining = total - matched;
  const practicum = decisions.some(
    (d) => d.id === 'practicum' && !d.matched.length,
  );
  const loads = new Map<string, number>();
  const unavailable = new Set(breaks);
  for (const { term, completed } of plan.items) {
    loads.set(term, (loads.get(term) ?? 0) + 1);
    if (completed) unavailable.add(term);
  }
  const occupied = [...loads.keys()].sort();
  const first = occupied[0] && occupied[0] < start ? occupied[0] : start;
  const fixed = coveredThrough(plan, matched, occupied);
  const lastDone = plan.items.reduce(
    (last, item) =>
      item.completed && item.term <= fixed && item.term > last
        ? item.term
        : last,
    '',
  );
  const projected = new Map<string, number>();
  let left = remaining - Number(practicum);
  let needsPracticum = practicum;
  let finish = fixed;
  for (const term of terms) {
    if (!left && !needsPracticum) break;
    if (
      term < start ||
      term < current ||
      term <= lastDone ||
      unavailable.has(term)
    )
      continue;
    if (!left) {
      if (term <= fixed || loads.has(term)) continue;
      projected.set(term, 1);
      finish = term;
      needsPracticum = false;
      break;
    }
    const slots = Math.min(left, pace - (loads.get(term) ?? 0));
    if (slots <= 0) continue;
    projected.set(term, slots);
    left -= slots;
    if (term > finish) finish = term;
  }
  const beyond = left > 0 || needsPracticum;
  const end = beyond ? terms[terms.length - 1] : finish;
  const active = new Set(projected.keys());
  if (matched > completed) {
    const counted = new Set(decisions.flatMap((decision) => decision.matched));
    for (const item of plan.items) {
      if (!item.completed && item.term <= end && counted.has(item.courseId))
        active.add(item.term);
    }
  }
  const span = terms.slice(terms.indexOf(first), terms.indexOf(end) + 1);
  let streak = 0;
  const longBreak = span.some((term) => {
    streak = breaks.includes(term) ? streak + 1 : 0;
    return streak === 3;
  });
  return {
    total,
    completed,
    matched,
    remaining,
    practicum,
    projected,
    finish: beyond || !total ? null : finish,
    active: active.size,
    longBreak,
    longSpan: span.length > 18 || (beyond && span.length === 18),
  };
}
