import { IconCalendar, IconCheck, IconGripVertical } from '@tabler/icons-react';
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import type { TuitionSchedule } from '@/lib/studentResources';
import { money } from '../costs/format';
import type { Residency } from '../costs/pricing';
import { defaultTerm } from '../costs/term';
import {
  getFutureCandidates,
  getPastSemesters,
  getTermLabel,
} from '../schedule/_lib/semesters';
import { type Plan, type PlanItem, type Progress } from './_lib';
import { courseHours, studyLoad, type Workloads } from './_lib/workload';
import { pricePlan, type Estimate } from './PlanCost';
import { catalog } from './storage';
import { useCourseDrag, type DropTarget } from './useCourseDrag';
import styles from './planner.module.css';

export function semesterChoices(now: Date, schedule: TuitionSchedule | null) {
  const { month, year } = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/New_York',
      month: 'numeric',
      year: 'numeric',
    })
      .formatToParts(now)
      .map(({ type, value }) => [type, value]),
  );
  const local = new Date(Number(year), Number(month) - 1, 1);
  const past = getPastSemesters(local);
  const future = getFutureCandidates(24, local);
  const suggested = schedule && defaultTerm(schedule.terms, now);
  return {
    initial:
      suggested && future.includes(suggested) ? suggested : past[0].value,
    years: [...past.map(({ value }) => value), ...future].map((term) =>
      term.slice(0, 4),
    ),
  };
}

export type Editor = {
  plan: Plan;
  progress: Progress;
  change: (next: Plan, message: string) => void;
  courseId: string;
  preferred: string;
  workloads: Workloads;
  select: (id: string) => void;
};

const seasons = [
  { code: '02', starts: 'January', theme: styles.spring },
  { code: '05', starts: 'May', theme: styles.summer },
  { code: '08', starts: 'August', theme: styles.fall },
];

function SeasonArt({ code }: { code: string }) {
  return (
    <svg
      className={styles.art}
      width='90'
      height='64'
      viewBox='0 0 90 64'
      aria-hidden='true'
      fill='none'
      stroke='currentColor'
      strokeWidth='1.8'
      strokeLinecap='round'
      strokeLinejoin='round'
    >
      {code === '02' ? (
        <>
          <path d='M8 60 Q43 52 73 5 M38 45 Q30 32 33 19 M55 29 Q73 30 83 18' />
          <path
            fill='currentColor'
            opacity='.32'
            d='M33 26 Q16 25 16 6 Q36 8 33 26 M42 43 Q55 32 73 43 Q60 55 42 43 M53 30 Q39 13 57 4 Q65 19 53 30'
          />
          <circle cx='34' cy='16' r='4' />
          <circle cx='83' cy='18' r='4' />
          <circle cx='73' cy='6' r='3' />
        </>
      ) : code === '05' ? (
        <>
          <circle cx='48' cy='29' r='16' fill='currentColor' opacity='.32' />
          <path d='M48 2v5 M67 10l-4 4 M75 29h-6 M29 10l4 4 M21 29h6 M13 45q9-6 18 0t18 0t18 0t18 0 M20 54q7-5 15 0t16 0t16 0t16 0' />
        </>
      ) : (
        <>
          <path d='M12 57Q40 50 68 9 M33 47l9-22 M47 36l18-8' />
          <path
            fill='currentColor'
            opacity='.32'
            d='M29 48Q19 28 29 13l8 8L49 4l4 12 26-14-6 23 10 4-19 11 6 7Q56 54 29 48Z'
          />
          <path d='M8 32Q21 28 18 17Q7 19 8 32Z M68 57Q82 47 87 55Q78 64 68 57Z' />
        </>
      )}
    </svg>
  );
}

// Plan.items keeps its existing courseId, term, completed shape and order.
// A position is an index among the destination term's other courses.
export function place(
  plan: Plan,
  courseId: string,
  term: string,
  index?: number,
): Plan {
  const current = plan.items.find((item) => item.courseId === courseId);
  if (current && current.term === term && index === undefined) return plan;
  const remaining = current
    ? plan.items.filter((item) => item !== current)
    : plan.items;
  const destination = remaining.filter((item) => item.term === term);
  const position = Math.min(
    Math.max(index ?? destination.length, 0),
    destination.length,
  );
  if (current && current.term === term) {
    const currentPosition = plan.items
      .filter((item) => item.term === term)
      .indexOf(current);
    if (currentPosition === position) return plan;
  }
  const nextItem: PlanItem = current
    ? { ...current, term }
    : { courseId, term, completed: false };
  let insertAt: number;
  if (position < destination.length) {
    insertAt = remaining.indexOf(destination[position]);
  } else if (destination.length) {
    insertAt = remaining.indexOf(destination[destination.length - 1]) + 1;
  } else {
    insertAt = remaining.length;
  }
  const items = [
    ...remaining.slice(0, insertAt),
    nextItem,
    ...remaining.slice(insertAt),
  ];
  return current
    ? { ...plan, items }
    : {
        ...plan,
        items,
        shortlist: (plan.shortlist ?? []).filter((id) => id !== courseId),
      };
}

function meterWidth(value: number, maximum: number) {
  if (!(maximum > 0)) return 0;
  return Math.max(0, Math.min(100, (100 * value) / maximum));
}

function dropMarkerIndex(
  items: readonly PlanItem[],
  draggedId: string,
  index: number,
) {
  let seen = 0;
  for (let position = 0; position < items.length; position += 1) {
    if (items[position].courseId === draggedId) continue;
    if (seen === index) return position;
    seen += 1;
  }
  return items.length;
}

function PlanImpact({
  estimate,
  current,
}: {
  estimate: Estimate;
  current: Estimate;
}) {
  const { priced, semesters, tuition, fees } = estimate;
  const total = tuition + fees;
  const partial = priced < semesters.length;
  const difference = total - current.tuition - current.fees;
  return (
    <div className={styles.impact}>
      <span>{priced && partial ? 'Plan subtotal' : 'Whole plan'}</span>
      <strong>
        {priced && Number.isSafeInteger(total) ? money(total) : 'Unavailable'}
      </strong>
      {partial ? (
        <small>
          {priced ? 'Partial pricing' : 'No rates'}: {priced} of{' '}
          {semesters.length} terms
        </small>
      ) : (
        current.priced === current.semesters.length &&
        Number.isSafeInteger(total) &&
        Number.isSafeInteger(current.tuition + current.fees) && (
          <small>
            {difference
              ? `${money(Math.abs(difference))} ${difference > 0 ? 'more' : 'less'} than now`
              : 'Same plan cost'}
          </small>
        )
      )}
    </div>
  );
}

type CourseRowsProps = Pick<
  Editor,
  'plan' | 'progress' | 'change' | 'select' | 'workloads'
> & {
  items: readonly PlanItem[];
  dropIndex?: number | null;
  draggingId?: string;
  registerGrip: (courseId: string) => (node: HTMLButtonElement | null) => void;
  onPointerDown: (
    event: ReactPointerEvent<HTMLButtonElement>,
    item: PlanItem,
  ) => void;
  onGripClick: (
    item: PlanItem,
    event: ReactMouseEvent<HTMLButtonElement>,
  ) => void;
  onGripKeyDown: (
    event: ReactKeyboardEvent<HTMLButtonElement>,
    item: PlanItem,
  ) => void;
};

function CourseRows({
  items,
  plan,
  progress,
  change,
  select,
  workloads,
  dropIndex = null,
  draggingId,
  registerGrip,
  onPointerDown,
  onGripClick,
  onGripKeyDown,
}: CourseRowsProps) {
  return (
    <ul className={styles.tiles}>
      {items.map((item, index) => {
        const { code, title, credits } = catalog[item.courseId];
        const group = progress.decisions.find(({ matched }) =>
          matched.includes(item.courseId),
        );
        const action = item.completed ? 'Undo completion' : 'Mark complete';
        const dropBefore = dropIndex === index;
        const dropAfter =
          dropIndex != null &&
          dropIndex === items.length &&
          index === items.length - 1;
        return (
          <li
            key={item.courseId}
            className={styles.row}
            data-course-id={item.courseId}
            data-dragging={draggingId === item.courseId ? 'true' : undefined}
            data-drop-before={dropBefore ? 'true' : undefined}
            data-drop-after={dropAfter ? 'true' : undefined}
          >
            <button
              type='button'
              className={styles.grip}
              aria-label={`Move ${code}`}
              ref={registerGrip(item.courseId)}
              onPointerDown={(event) => onPointerDown(event, item)}
              onClick={(event) => onGripClick(item, event)}
              onKeyDown={(event) => onGripKeyDown(event, item)}
            >
              <IconGripVertical size={18} aria-hidden />
            </button>
            <button
              type='button'
              className={styles.course}
              onClick={() => select(item.courseId)}
            >
              <strong>{code}</strong>
              <span className={item.completed ? styles.done : styles.pending}>
                {item.completed ? (
                  <IconCheck size={16} aria-hidden />
                ) : (
                  <IconCalendar size={16} aria-hidden />
                )}
                {item.completed ? 'Completed' : 'Planned'}
              </span>
              <span className={styles.courseTitle}>{title}</span>
              <span className={styles.caption}>
                {credits} credits · {courseHours(workloads[item.courseId])} ·{' '}
                {group?.label ?? 'Not counted toward this track'}
              </span>
            </button>
            <div className={styles.actions}>
              <button
                type='button'
                aria-label={`${action}: ${code}`}
                onClick={() =>
                  change(
                    {
                      ...plan,
                      items: plan.items.map((entry) =>
                        entry === item
                          ? { ...item, completed: !item.completed }
                          : entry,
                      ),
                    },
                    `${code} marked ${item.completed ? 'planned' : 'complete'}.`,
                  )
                }
              >
                {action}
              </button>
              <button
                type='button'
                id={`edit-${item.courseId}`}
                aria-label={`Edit: ${code}`}
                onClick={() => select(item.courseId)}
              >
                Edit
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

type Props = Editor & {
  year: string;
  estimate: Estimate;
  schedule: TuitionSchedule | null;
  residency?: Residency;
  target: number;
  browse: (term: string) => void;
  apply: (plan: Plan, term: string) => void;
};

export function Timeline({
  year,
  estimate,
  schedule,
  residency,
  target,
  browse,
  apply,
  ...editor
}: Props) {
  const { courseId, preferred, plan, workloads, progress, change, select } =
    editor;
  const timeline = useRef<HTMLDivElement>(null);
  const grips = useRef(new Map<string, HTMLButtonElement>());
  const [focusCourse, setFocusCourse] = useState('');
  const [notice, setNotice] = useState('');
  const moving = plan.items.some((item) => item.courseId === courseId);

  function commitMove(courseIdToMove: string, targetDrop: DropTarget) {
    const entry = plan.items.find((item) => item.courseId === courseIdToMove);
    if (!entry) return;
    const next = place(plan, courseIdToMove, targetDrop.term, targetDrop.index);
    const code = catalog[courseIdToMove].code;
    const label = getTermLabel(targetDrop.term);
    if (next === plan) {
      setNotice(`No change: ${code} stays in ${label}.`);
      grips.current.get(courseIdToMove)?.focus();
      return;
    }
    setNotice('');
    setFocusCourse(courseIdToMove);
    change(
      next,
      entry.term === targetDrop.term
        ? `Moved ${code} within ${label}.`
        : `Moved ${code} to ${label}.`,
    );
  }

  function cancelMove(courseIdToCancel: string) {
    setNotice('Move cancelled.');
    grips.current.get(courseIdToCancel)?.focus();
  }

  const { drag, dragging, startPointer, gripClick } = useCourseDrag({
    timeline,
    onMove: commitMove,
    onCancel: cancelMove,
    onStart: () => setNotice(''),
  });
  const movingId = dragging?.courseId ?? '';

  useEffect(() => {
    if (!focusCourse) return;
    const handle = grips.current.get(focusCourse);
    if (!handle) return;
    handle.focus();
    setFocusCourse('');
  }, [focusCourse, plan]);

  function gripKeyDown(
    event: ReactKeyboardEvent<HTMLButtonElement>,
    item: PlanItem,
  ) {
    if (drag) return;
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    const termItems = plan.items.filter((entry) => entry.term === item.term);
    const index = termItems.findIndex(
      (entry) => entry.courseId === item.courseId,
    );
    const nextIndex = event.key === 'ArrowUp' ? index - 1 : index + 1;
    if (index < 0 || nextIndex < 0 || nextIndex >= termItems.length) return;
    const next = place(plan, item.courseId, item.term, nextIndex);
    if (next === plan) return;
    setNotice('');
    setFocusCourse(item.courseId);
    change(
      next,
      `Moved ${catalog[item.courseId].code} ${event.key === 'ArrowUp' ? 'up' : 'down'} in ${getTermLabel(item.term)}.`,
    );
  }

  function registerGrip(courseIdToRegister: string) {
    return (node: HTMLButtonElement | null) => {
      if (node) grips.current.set(courseIdToRegister, node);
      else grips.current.delete(courseIdToRegister);
    };
  }

  const tileControls = {
    registerGrip,
    onPointerDown: (
      event: ReactPointerEvent<HTMLButtonElement>,
      item: PlanItem,
    ) => startPointer(event, item.courseId),
    onGripClick: (item: PlanItem, event: ReactMouseEvent<HTMLButtonElement>) =>
      gripClick(item.courseId, select, event),
    onGripKeyDown: gripKeyDown,
  };

  const draggedItem = dragging
    ? plan.items.find((item) => item.courseId === dragging.courseId)
    : undefined;
  const dragPlan = dragging?.target
    ? place(
        plan,
        dragging.courseId,
        dragging.target.term,
        dragging.target.index,
      )
    : plan;
  const dragTerms = dragging?.target
    ? new Set([dragging.target.term, draggedItem?.term])
    : null;
  const summaries = seasons.map(({ code, starts, theme }) => {
    const term = year + code;
    const actualSemester = estimate.semesters.find(
      (entry) => entry.term === term,
    );
    const proposed = dragging
      ? dragTerms?.has(term)
        ? dragPlan
        : plan
      : courseId
        ? place(plan, courseId, term)
        : plan;
    const projection =
      proposed === plan ? estimate : pricePlan(proposed, schedule, residency);
    const semester = projection.semesters.find((entry) => entry.term === term);
    const items = semester?.items ?? [];
    const dropTarget = !!dragging && dragging.target?.term === term;
    const actualItems = actualSemester?.items ?? [];
    return {
      term,
      code,
      starts,
      theme,
      proposed,
      projection,
      semester,
      items,
      actual: actualSemester,
      dropTarget,
      samePlace: dropTarget && dragPlan === plan,
      actualHours: studyLoad(actualItems, workloads).hours,
      actualTotal: actualSemester?.total ?? 0,
      ...studyLoad(items, workloads),
    };
  });
  const scale = Math.max(
    target * 1.2,
    ...summaries.map(({ hours, actualHours }) =>
      dragging ? (actualHours ?? 0) : (hours ?? 0),
    ),
  );
  const costScale = Math.max(
    ...summaries.map(({ semester, actualTotal }) =>
      dragging ? actualTotal : (semester?.total ?? 0),
    ),
  );
  const other = estimate.semesters.filter(({ term }) => !term.startsWith(year));
  const dragged = dragging ? catalog[dragging.courseId] : undefined;
  const boardProps = {
    plan,
    progress,
    change,
    select,
    workloads,
    draggingId: movingId || undefined,
    ...tileControls,
  };

  return (
    <>
      {!courseId && plan.items.length > 0 && (
        <p className={styles.moveCue}>
          Drag the handle or select a course to move it.
        </p>
      )}
      <div
        ref={timeline}
        className={styles.seasons}
        data-dragging={dragging ? 'true' : undefined}
      >
        {summaries.map(
          ({
            term,
            code,
            starts,
            theme,
            proposed,
            projection,
            semester,
            items,
            actual,
            dropTarget,
            samePlace,
            hours,
            label: workload,
            missing,
          }) => {
            const label = getTermLabel(term);
            const here = !!courseId && proposed === plan;
            const others = items.filter((item) => item.courseId !== courseId);
            const room =
              hours === null ? null : Math.round((target - hours) * 10) / 10;
            const price = semester?.total;
            const workloadOverflow =
              hours !== null && scale > 0 && hours > scale;
            const costOverflow =
              price != null && costScale > 0 && price > costScale;
            const chosen = preferred === term;
            const laneItems = actual?.items ?? [];
            const markerIndex =
              dragging && dropTarget && !samePlace
                ? dropMarkerIndex(
                    laneItems,
                    dragging.courseId,
                    dragging.target?.index ?? 0,
                  )
                : null;
            return (
              <section
                key={term}
                aria-labelledby={`term-${term}`}
                className={`${styles.term} ${theme}`}
                data-selected={chosen}
                data-term={term}
                data-drop-target={dropTarget ? 'true' : undefined}
              >
                <div className={styles.laneRail}>
                  <div className={styles.seasonTitle}>
                    <div>
                      <h3 id={`term-${term}`}>{label}</h3>
                      <p>
                        Starts in {starts} · {semester?.credits ?? 0} credits
                      </p>
                      {courseId && chosen && (
                        <strong>
                          <IconCheck size={16} aria-hidden /> Selected term
                        </strong>
                      )}
                    </div>
                    <SeasonArt code={code} />
                  </div>
                  <span className={styles.dropHint} aria-live='polite'>
                    {dropTarget && dragging
                      ? samePlace
                        ? 'Same place'
                        : `Drop ${dragged?.code ?? 'course'} here`
                      : ''}
                  </span>
                  <div className={styles.laneMetrics}>
                    <div className={styles.metric}>
                      <strong>{workload}</strong>
                      <span>
                        {room === null
                          ? 'Check cross-listed courses'
                          : missing
                            ? `Missing ${missing} ${missing === 1 ? 'average' : 'averages'}`
                            : room < 0
                              ? `${-room} h over target`
                              : room
                                ? `${room} h free`
                                : 'At target'}
                      </span>
                    </div>
                    {hours !== null && (
                      <div
                        className={styles.meter}
                        data-overflow={workloadOverflow ? 'true' : undefined}
                        aria-hidden='true'
                      >
                        <span
                          style={{
                            width: `${meterWidth(hours, scale)}%`,
                          }}
                        />
                        <i
                          style={{
                            left: `${meterWidth(target, scale)}%`,
                          }}
                        />
                      </div>
                    )}
                    {residency && (
                      <>
                        <div className={styles.metric}>
                          <span>Term cost</span>
                          <strong>
                            {!semester
                              ? 'No courses'
                              : price == null
                                ? 'Estimate unavailable'
                                : `Estimated ${money(price)}`}
                          </strong>
                        </div>
                        <div
                          className={styles.meter}
                          data-overflow={costOverflow ? 'true' : undefined}
                          aria-hidden='true'
                        >
                          {price != null && costScale > 0 && (
                            <span
                              style={{
                                width: `${meterWidth(price, costScale)}%`,
                              }}
                            />
                          )}
                        </div>
                        {courseId && (
                          <PlanImpact
                            estimate={projection}
                            current={estimate}
                          />
                        )}
                      </>
                    )}
                  </div>
                </div>
                <div className={styles.laneBody}>
                  {courseId ? (
                    <p className={styles.caption}>
                      {others.length
                        ? `With ${others.map(({ courseId }) => catalog[courseId].code).join(', ')}`
                        : 'No other courses'}
                    </p>
                  ) : laneItems.length > 0 ? (
                    <CourseRows
                      {...boardProps}
                      items={laneItems}
                      dropIndex={markerIndex}
                    />
                  ) : (
                    <p className={styles.emptyLane}>No courses yet</p>
                  )}
                </div>
                {courseId ? (
                  <button
                    type='button'
                    className={styles.primary}
                    disabled={here}
                    onClick={() => apply(proposed, term)}
                  >
                    {here
                      ? 'Already here'
                      : `${moving ? 'Move' : 'Add'} to ${label}`}
                  </button>
                ) : (
                  <button
                    type='button'
                    aria-pressed={chosen}
                    onClick={() => browse(term)}
                  >
                    {chosen && <IconCheck size={18} aria-hidden />}
                    {chosen ? 'Choosing for' : 'Find courses for'} {label}
                  </button>
                )}
              </section>
            );
          },
        )}
      </div>
      {!courseId && other.length > 0 && (
        <section className={styles.other} aria-label='Other planned semesters'>
          {other.map((semester) => (
            <div key={semester.term}>
              <h3>{getTermLabel(semester.term)}</h3>
              <p>
                {semester.credits} credits
                {residency &&
                  ` · ${semester.total == null ? 'Estimate unavailable' : `Estimated ${money(semester.total)}`}`}
              </p>
              <CourseRows {...boardProps} items={semester.items} />
            </div>
          ))}
        </section>
      )}
      <p className={styles.feedback} aria-live='polite'>
        {notice}
      </p>
      <div className={styles.printOnly} aria-hidden='true'>
        {estimate.semesters.map(({ term, items, total, credits }) => (
          <section key={term}>
            <strong>
              {getTermLabel(term)} · {credits} credits
              {residency &&
                ` · ${total == null ? 'Estimate unavailable' : money(total)}`}
            </strong>
            {items.map(({ courseId, completed }) => (
              <p key={courseId}>
                {catalog[courseId].code} {catalog[courseId].title} ·{' '}
                {completed ? 'Completed' : 'Planned'} ·{' '}
                {courseHours(workloads[courseId])}
              </p>
            ))}
          </section>
        ))}
      </div>
    </>
  );
}
