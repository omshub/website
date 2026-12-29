import { courses, programs, type Plan, type PlanItem } from './index';

export type DropTarget = { term: string; index: number };

const known = new Set(courses.map(({ id }) => id));

export function place(
  plan: Plan,
  ids: ReadonlySet<string>,
  { term, index }: { term: string; index?: number },
  year: string,
): Plan {
  const track = programs[plan.program].tracks.find(
    ({ id }) => id === plan.track,
  );
  if (!track || !ids.size || !/^20\d{2}(02|05|08)$/.test(term)) return plan;
  const moving: PlanItem[] = [];
  const remaining: PlanItem[] = [];
  const destination: PlanItem[] = [];
  const additions = new Set(ids);
  for (const item of plan.items) {
    if (ids.has(item.courseId)) {
      if (!additions.delete(item.courseId)) return plan;
      moving.push(item);
    } else {
      remaining.push(item);
      if (item.term === term) destination.push(item);
    }
  }
  if (!term.startsWith(year) && !plan.items.some((item) => item.term === term))
    return plan;
  const gap = index ?? destination.length;
  if (!Number.isInteger(gap) || gap < 0 || gap > destination.length)
    return plan;
  if (!additions.size && moving.every((item) => item.term === term)) {
    // Comparing with the current semester preserves the existing position.
    if (index === undefined) return plan;
    const lane = plan.items.filter((item) => item.term === term);
    if (moving.every((item, offset) => lane[gap + offset] === item))
      return plan;
  }

  // The displayed year precedes the chronological list of other semesters.
  moving.sort(
    (a, b) =>
      Number(b.term.startsWith(year)) - Number(a.term.startsWith(year)) ||
      a.term.localeCompare(b.term),
  );
  const group = moving.map((item) =>
    item.term === term ? item : { ...item, term },
  );
  for (const courseId of additions) {
    if (
      !known.has(courseId) ||
      !(
        plan.shortlist?.includes(courseId) ||
        track.requirements.some(({ options }) => options.includes(courseId))
      )
    )
      return plan;
    group.push({ courseId, term, completed: false });
  }
  const insertAt = destination[gap]
    ? remaining.indexOf(destination[gap])
    : destination.length
      ? remaining.indexOf(destination[gap - 1]) + 1
      : remaining.length;
  remaining.splice(insertAt, 0, ...group);
  const next = { ...plan, items: remaining };
  if (additions.size && plan.shortlist)
    next.shortlist = plan.shortlist.filter((id) => !additions.has(id));
  return next;
}

export function gaps(plan: Plan, ids: ReadonlySet<string>, term: string) {
  return plan.items.filter(
    (item) => item.term === term && !ids.has(item.courseId),
  );
}
