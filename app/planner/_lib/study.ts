import { getProgress, type Plan, type Progress } from './index';

export type Pace = 1 | 2 | 3;

export type Study = {
  start: string;
  pace: Pace;
  breaks: string[];
  skipSummers?: true;
  openSummers?: string[];
  targets?: Record<string, Pace>;
};

export const years = Array.from({ length: 100 }, (_, i) => String(2000 + i));
export const seasons = ['02', '05', '08'];
export const terms = years.flatMap((year) =>
  seasons.map((code) => year + code),
);

export const patternLimit = 18;

export type StudyWindow = {
  from: string;
  skip: (term: string) => string | undefined;
};

export function previewPattern(input: string, { from, skip }: StudyWindow) {
  const text = input.replace(/\s/g, '');
  if (!/^[123]+(?:[,;/–-][123]+)*$/.test(text))
    return { error: 'Enter 1, 2 or 3 per semester. Try 2112 or 2, 1, 1, 2.' };
  const digits = text.replace(/[^123]/g, '');
  if (digits.length > patternLimit)
    return { error: `Use at most ${patternLimit} semesters per pattern.` };
  const targets: Record<string, Pace> = {};
  const preview = [];
  let index = 0;
  for (const term of terms) {
    if (term < from) continue;
    const reason = skip(term);
    if (reason) {
      preview.push({ term, reason });
      continue;
    }
    const digit = digits[index++];
    const load: Pace = digit === '1' ? 1 : digit === '2' ? 2 : 3;
    targets[term] = load;
    preview.push({ term, load });
    if (index === digits.length) return { targets, preview };
  }
  return {
    error: 'Not enough open semesters through Fall 2099. Shorten the pattern.',
  };
}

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

export function isOff(study: Study | undefined, term: string): boolean {
  if (!study) return false;
  return (
    study.breaks.includes(term) ||
    (study.skipSummers === true &&
      term.endsWith('05') &&
      !study.openSummers?.includes(term))
  );
}

export function setBreak(study: Study, term: string, off: boolean): Study {
  if (off === isOff(study, term)) return study;
  const next = {
    ...study,
    breaks: off
      ? [...study.breaks, term].sort()
      : study.breaks.filter((value) => value !== term),
  };
  if (study.skipSummers && term.endsWith('05')) {
    const open = study.openSummers ?? [];
    next.openSummers = off
      ? open.filter((value) => value !== term)
      : [...open, term].sort();
    if (!next.openSummers.length) delete next.openSummers;
  }
  return next;
}

export function toggleBreak(plan: Plan, study: Study, term: string): Plan {
  if (!terms.includes(term) || plan.items.some((item) => item.term === term))
    return plan;
  return { ...plan, study: setBreak(study, term, !isOff(study, term)) };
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
  const { start, pace, targets } = study;
  const { decisions } = progress;
  const total = decisions.reduce((n, d) => n + d.required, 0);
  const completed = decisions.reduce((n, d) => n + d.completed.length, 0);
  const matched = countSlots(progress);
  const remaining = total - matched;
  const practicum = decisions.some(
    (d) => d.id === 'practicum' && !d.matched.length,
  );
  const loads = new Map<string, number>();
  const done = new Set<string>();
  for (const { term, completed } of plan.items) {
    loads.set(term, (loads.get(term) ?? 0) + 1);
    if (completed) done.add(term);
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
  const from = start > current ? start : current;
  function skip(term: string) {
    if (done.has(term)) return 'Completed';
    if (isOff(study, term)) return 'Off';
    return term <= lastDone ? 'Before completion' : undefined;
  }
  function capacity(term: string) {
    return (targets?.[term] ?? pace) - (loads.get(term) ?? 0);
  }
  const projected = new Map<string, number>();
  let left = remaining - Number(practicum);
  let needsPracticum = practicum;
  let finish = fixed;
  for (const term of terms) {
    if (!left && !needsPracticum) break;
    if (term < from || skip(term)) continue;
    if (!left) {
      if (term <= fixed || loads.has(term)) continue;
      projected.set(term, 1);
      finish = term;
      needsPracticum = false;
      break;
    }
    const slots = Math.min(left, capacity(term));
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
      if (
        !done.has(item.term) &&
        item.term <= end &&
        counted.has(item.courseId)
      )
        active.add(item.term);
    }
  }
  const span = terms.slice(terms.indexOf(first), terms.indexOf(end) + 1);
  let streak = 0;
  const longBreak = span.some((term) => {
    streak = isOff(study, term) ? streak + 1 : 0;
    return streak === 3;
  });
  return {
    total,
    completed,
    matched,
    remaining,
    practicum,
    projected,
    from,
    skip,
    capacity,
    finish: beyond || !total ? null : finish,
    active: active.size,
    longBreak,
    longSpan: span.length > 18 || (beyond && span.length === 18),
  };
}
