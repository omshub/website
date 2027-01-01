import { IconCalendar, IconCheck, IconGripVertical } from '@tabler/icons-react';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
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
import { place } from './_lib/placement';
import { isOff, toggleBreak, type Study } from './_lib/study';
import type { Placement } from './usePlacement';
import SelectionBar, { ChooseSpot } from './SelectionBar';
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
    current: past[0].value,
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
  placement: Placement;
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

function meterWidth(value: number, maximum: number) {
  if (!(maximum > 0)) return 0;
  return Math.max(0, Math.min(100, (100 * value) / maximum));
}

function dropMarkerIndex(
  items: readonly PlanItem[],
  ids: ReadonlySet<string>,
  index: number,
) {
  let seen = 0;
  for (let position = 0; position < items.length; position += 1) {
    if (ids.has(items[position].courseId)) continue;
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
      <span>{priced && partial ? 'Plan subtotal' : 'Placed courses'}</span>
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
  'plan' | 'progress' | 'change' | 'select' | 'workloads' | 'placement'
> & {
  items: readonly PlanItem[];
  dropIndex?: number | null;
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
  placement,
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
        const { selection, dragging } = placement;
        const picked = selection?.has(item.courseId);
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
            data-dragging={dragging?.ids.has(item.courseId) || undefined}
            data-picked={picked}
            data-drop-before={dropBefore ? 'true' : undefined}
            data-drop-after={dropAfter ? 'true' : undefined}
          >
            {(!selection || picked) && (
              <button
                type='button'
                className={styles.grip}
                id={`move-${item.courseId}`}
                aria-label={
                  selection
                    ? `Move ${selection.size} selected with ${code}`
                    : `Move ${code}`
                }
                {...placement.grip(item.courseId)}
                onKeyDown={(event) => onGripKeyDown(event, item)}
              >
                <IconGripVertical size={18} aria-hidden />
              </button>
            )}
            <button
              type='button'
              className={styles.course}
              aria-pressed={picked}
              onClick={() => select(item.courseId)}
            >
              {selection && (
                <span className={styles.check} aria-hidden>
                  {picked && <IconCheck size={16} />}
                </span>
              )}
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
            {!selection && (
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
            )}
          </li>
        );
      })}
    </ul>
  );
}

type Props = Editor & {
  study?: Study;
  year: string;
  estimate: Estimate;
  schedule: TuitionSchedule | null;
  residency?: Residency;
  target: number;
  browse: (term: string) => void;
  apply: (plan: Plan, term: string) => void;
};

export function Timeline({
  study,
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
  const { placement } = editor;
  const { selection, drag, dragging, notice, setNotice } = placement;
  const moving = plan.items.some((item) => item.courseId === courseId);

  function gripKeyDown(
    event: ReactKeyboardEvent<HTMLButtonElement>,
    item: PlanItem,
  ) {
    if (drag || selection) return;
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    const termItems = plan.items.filter((entry) => entry.term === item.term);
    const index = termItems.findIndex(
      (entry) => entry.courseId === item.courseId,
    );
    const nextIndex = event.key === 'ArrowUp' ? index - 1 : index + 1;
    if (index < 0 || nextIndex < 0 || nextIndex >= termItems.length) return;
    const next = place(
      plan,
      new Set([item.courseId]),
      { term: item.term, index: nextIndex },
      year,
    );
    if (next === plan) return;
    setNotice('');
    event.currentTarget.focus();
    change(
      next,
      `Moved ${catalog[item.courseId].code} ${event.key === 'ArrowUp' ? 'up' : 'down'} in ${getTermLabel(item.term)}.`,
    );
  }

  const dragPlan = dragging?.target
    ? place(plan, dragging.ids, dragging.target, year)
    : plan;
  const dragEstimate =
    dragPlan === plan ? estimate : pricePlan(dragPlan, schedule, residency);
  const summaries = seasons.map(({ code, starts, theme }) => {
    const term = year + code;
    const actualSemester = estimate.semesters.find(
      (entry) => entry.term === term,
    );
    const proposed = courseId
      ? place(plan, new Set([courseId]), { term }, year)
      : dragPlan;
    const projection =
      proposed === dragPlan
        ? dragEstimate
        : pricePlan(proposed, schedule, residency);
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
    placement,
    onGripKeyDown: gripKeyDown,
  };

  return (
    <>
      {selection ? (
        <p className={styles.moveCue}>
          Select courses here or in Explore. Drag a handle or choose Place.
        </p>
      ) : (
        !courseId &&
        plan.items.length > 0 && (
          <p className={styles.moveCue}>
            Drag the handle or select a course to move it.
          </p>
        )
      )}
      <div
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
            const off = isOff(study, term);
            const breakButton =
              study &&
              !selection &&
              !courseId &&
              (actual?.items.length ? (
                <span className={styles.caption}>
                  Move courses first to take this semester off.
                </span>
              ) : (
                <button
                  type='button'
                  aria-label={off ? `Reopen ${label}` : `Take ${label} off`}
                  onClick={() => {
                    const next = toggleBreak(plan, study, term);
                    setNotice('');
                    change(
                      next,
                      `${label} ${off ? 'reopened' : 'marked off'}.`,
                    );
                  }}
                >
                  {off ? 'Reopen semester' : 'Take semester off'}
                </button>
              ));
            if (off)
              return (
                <section
                  key={term}
                  aria-labelledby={`term-${term}`}
                  className={`${styles.term} ${theme} ${styles.off}`}
                >
                  <div className={`${styles.laneRail} ${styles.seasonTitle}`}>
                    <h3 id={`term-${term}`} tabIndex={-1}>
                      {label}
                    </h3>
                    <SeasonArt code={code} />
                  </div>
                  <div className={styles.laneBody}>
                    <strong>Semester off</strong>
                    {breakButton || (
                      <p>Reopen this semester before placing courses.</p>
                    )}
                  </div>
                </section>
              );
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
                    dragging.ids,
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
                      <h3 id={`term-${term}`} tabIndex={-1}>
                        {label}
                      </h3>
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
                        : selection
                          ? `Drop ${selection.size} here · Position ${1 + (dragging.target?.index ?? 0)}`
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
                <div className={styles.actions}>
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
                  {breakButton}
                </div>
              </section>
            );
          },
        )}
        {!courseId && other.length > 0 && (
          <section
            className={styles.other}
            aria-label='Other planned semesters'
          >
            {other.map(({ term, items }) => {
              const projected = dragEstimate.semesters.find(
                (entry) => entry.term === term,
              );
              const drop = dragging?.target?.term === term;
              return (
                <div
                  key={term}
                  data-term={term}
                  data-drop-target={drop || undefined}
                >
                  <h3>{getTermLabel(term)}</h3>
                  <p>
                    {projected?.credits ?? 0} credits ·{' '}
                    {studyLoad(projected?.items ?? [], workloads).label}
                    {residency &&
                      ` · ${!projected ? 'No courses' : projected.total == null ? 'Estimate unavailable' : `Estimated ${money(projected.total)}`}`}
                  </p>
                  <CourseRows
                    {...boardProps}
                    items={items}
                    dropIndex={
                      drop && dragging?.target && plan !== dragPlan
                        ? dropMarkerIndex(
                            items,
                            dragging.ids,
                            dragging.target.index,
                          )
                        : null
                    }
                  />
                </div>
              );
            })}
          </section>
        )}
      </div>
      {courseId && placement.choosing && (
        <ChooseSpot
          {...{
            placement,
            plan,
            year,
            preferred,
            schedule,
            residency,
            workloads,
          }}
          first={courseId}
          ids={new Set([courseId])}
        />
      )}
      {selection && (
        <SelectionBar
          {...{
            placement,
            plan,
            year,
            preferred,
            schedule,
            residency,
            workloads,
          }}
          ids={selection}
          samePlace={dragPlan === plan}
        />
      )}
      {!selection && (
        <p className={styles.feedback} aria-live='polite'>
          {notice}
        </p>
      )}
      <div className={styles.printOnly} aria-hidden='true'>
        {study?.skipSummers && (
          <p>
            Summers off
            {study.openSummers &&
              ` except ${study.openSummers.map(getTermLabel).join(', ')}`}
          </p>
        )}
        {study && study.breaks.length > 0 && (
          <p>Semesters off: {study.breaks.map(getTermLabel).join(', ')}</p>
        )}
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
