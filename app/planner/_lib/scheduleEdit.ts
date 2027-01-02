import type { Plan, PlanItem } from './index';
import {
  isOff,
  seasons,
  setBreak,
  terms,
  years,
  type Pace,
  type Study,
} from './study';

export type ScheduleEdit =
  | { kind: 'summers'; skip: boolean }
  | { kind: 'year'; year: string; off: boolean }
  | { kind: 'term'; term: string; load: 'off' | 'auto' | Pace };

function settings(
  study: Study,
  edit: ScheduleEdit,
  fixed: ReadonlySet<string>,
): Study | null {
  switch (edit.kind) {
    case 'summers': {
      if (edit.skip === !!study.skipSummers) return study;
      const next = { ...study };
      if (edit.skip) {
        next.skipSummers = true;
        const open = [...fixed].filter((term) => term.endsWith('05'));
        if (open.length) next.openSummers = open.sort();
      } else {
        delete next.skipSummers;
        delete next.openSummers;
      }
      return next;
    }
    case 'year': {
      if (!years.includes(edit.year)) return null;
      const year = seasons.map((season) => edit.year + season);
      if (edit.off && year.some((term) => fixed.has(term))) return null;
      const breaks = study.breaks.filter((term) => !term.startsWith(edit.year));
      if (edit.off) breaks.push(...year);
      if (breaks.length === study.breaks.length) return study;
      const next = { ...study, breaks: breaks.sort() };
      if (edit.off && next.openSummers) {
        next.openSummers = next.openSummers.filter(
          (term) => !term.startsWith(edit.year),
        );
        if (!next.openSummers.length) delete next.openSummers;
      }
      return next;
    }
    case 'term': {
      const { term, load } = edit;
      if (!terms.includes(term) || fixed.has(term)) return null;
      const next = setBreak(study, term, load === 'off');
      if (load === 'off') return next;
      const target = load === 'auto' ? undefined : load;
      if (study.targets?.[term] === target) return next;
      const targets = { ...study.targets };
      if (target) targets[term] = target;
      else delete targets[term];
      const result = { ...next };
      if (Object.keys(targets).length) result.targets = targets;
      else delete result.targets;
      return result;
    }
  }
}

export function scheduleEdit(
  plan: Plan,
  study: Study,
  current: string,
  edit: ScheduleEdit,
): Plan | null {
  let from = study.start > current ? study.start : current;
  if (edit.kind === 'term' && edit.term > from) from = edit.term;
  if (edit.kind === 'year' && edit.year + '02' > from) from = edit.year + '02';
  const fixed = new Set<string>();
  const lanes = new Map<string, PlanItem[]>();
  let last = '';
  for (const item of plan.items) {
    if (item.completed || item.term < from) fixed.add(item.term);
    if (item.term > last) last = item.term;
    const lane = lanes.get(item.term);
    if (lane) lane.push(item);
    else lanes.set(item.term, [item]);
  }
  const next = settings(study, edit, fixed);
  if (!next) return null;
  if (next === study) return plan;
  if (last < from) return { ...plan, study: next };

  // Pair courses and seats in calendar order, preserving the order within a lane.
  // A surplus of courses spills forward. Extra seats pull later courses earlier.
  const courses: PlanItem[] = [];
  const seats: string[] = [];
  let requested = 0;
  for (const term of terms) {
    if (term < from) continue;
    if (term > last && courses.length <= seats.length) break;
    const lane = lanes.get(term);
    if (fixed.has(term)) {
      // No new work in completed terms, and never pass a fixed planned course.
      if (
        courses.length > seats.length &&
        lane?.some((item) => !item.completed)
      )
        return null;
      if (seats.length > courses.length) seats.length = courses.length;
      requested = 0;
      continue;
    }
    const overflow = courses.length - seats.length;
    if (lane) courses.push(...lane);
    if (isOff(next, term)) continue;
    const count = lane?.length ?? 0;
    const limit = next.targets?.[term] ?? next.pace;
    const direct = edit.kind === 'term' && edit.term === term;
    const previous = study.targets?.[term] ?? study.pace;
    let slots = count;
    if (
      isOff(study, term) ||
      (direct && (edit.load !== 'auto' || limit > previous))
    ) {
      slots = limit;
    } else if (overflow > 0 || direct) {
      slots = Math.min(count + overflow, limit);
    } else if (overflow < 0) {
      // Don't close intentional gaps to refill a vacancy farther up the plan.
      // Only the semester explicitly requested can pull across a gap.
      if (!count) seats.length = Math.max(courses.length, requested);
      else slots = Math.min(count, Math.max(count + overflow, limit));
    }
    for (let i = 0; i < slots; i++) seats.push(term);
    if (direct) requested = seats.length;
  }
  if (courses.length > seats.length) return null;
  if (courses.every((item, i) => item.term === seats[i]))
    return { ...plan, study: next };
  const items = plan.items.filter((item) => fixed.has(item.term));
  courses.forEach((item, i) => {
    const term = seats[i];
    items.push(item.term === term ? item : { ...item, term });
  });
  items.sort((a, b) => a.term.localeCompare(b.term));
  return { ...plan, study: next, items };
}
