import { UnstyledButton } from '@mantine/core';
import { IconCalendar, IconCheck } from '@tabler/icons-react';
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
import {
  actions,
  DragHandle,
  feedback,
  PlanButton,
  plannerSeasons,
  printOnly,
} from './PlannerControls';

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

const lane =
  'relative flex min-w-0 flex-col gap-2 rounded-lg border-0 border-t-2 border-solid border-t-(color:--season) p-3 wrap-anywhere ring-1 ring-st-line';
const seasonHeader =
  'flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5';
const metric =
  'flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-sm/normal text-st-muted tabular-nums';
const mainFigure = 'text-base font-semibold text-st-ink';

function meterWidth(value: number, maximum: number) {
  if (!(maximum > 0)) return 0;
  return Math.max(0, Math.min(100, (100 * value) / maximum));
}

function LaneMeter({
  value,
  maximum,
  target,
}: {
  value: number | null;
  maximum: number;
  target?: number;
}) {
  const overflow = value != null && maximum > 0 && value > maximum;
  return (
    <div
      className='relative mt-1 mb-2 h-1.5 rounded-lg bg-st-subtle data-[overflow=true]:after:absolute data-[overflow=true]:after:inset-y-0 data-[overflow=true]:after:right-0 data-[overflow=true]:after:w-[0.55rem] data-[overflow=true]:after:rounded-r-lg data-[overflow=true]:after:bg-[repeating-linear-gradient(135deg,transparent_0_2px,var(--color-st-ink)_2px_4px)] data-[overflow=true]:after:opacity-75 data-[overflow=true]:after:pointer-events-none'
      data-overflow={overflow || undefined}
      aria-hidden='true'
    >
      {value != null && maximum > 0 && (
        <span
          className='block h-full rounded-[inherit] bg-(--season)'
          style={{ width: `${meterWidth(value, maximum)}%` }}
        />
      )}
      {target != null && (
        <i
          className='absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-solid border-st-surface bg-st-ink'
          style={{ left: `${meterWidth(target, maximum)}%` }}
        />
      )}
    </div>
  );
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
    <div className={metric}>
      <span>{priced && partial ? 'Plan subtotal' : 'Placed courses'}</span>
      <strong className={mainFigure}>
        {priced && Number.isSafeInteger(total) ? money(total) : 'Unavailable'}
      </strong>
      {partial ? (
        <small className='flex-[1_0_100%] text-sm/normal'>
          {priced ? 'Partial pricing' : 'No rates'}: {priced} of{' '}
          {semesters.length} terms
        </small>
      ) : (
        current.priced === current.semesters.length &&
        Number.isSafeInteger(total) &&
        Number.isSafeInteger(current.tuition + current.fees) && (
          <small className='flex-[1_0_100%] text-sm/normal'>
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
    <ul className='relative m-0 grid grid-cols-1 list-none gap-2 p-0'>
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
            className={`relative grid grid-cols-[2.5rem_minmax(0,1fr)] gap-1 rounded-md border border-solid border-st-line bg-st-canvas py-2 pr-2.5 pl-1 data-[dragging=true]:border-dashed data-[dragging=true]:opacity-55 data-[picked=true]:bg-st-subtle data-[picked=true]:inset-ring-2 data-[picked=true]:inset-ring-st-brand ${
              dropBefore || dropAfter
                ? 'before:absolute before:inset-x-0 before:z-1 before:h-1 before:rounded-full before:bg-st-gold data-[drop-before=true]:before:-top-1.5 data-[drop-after=true]:before:-bottom-1.5'
                : ''
            }`}
            data-course-id={item.courseId}
            data-dragging={dragging?.ids.has(item.courseId) || undefined}
            data-picked={picked}
            data-drop-before={dropBefore ? 'true' : undefined}
            data-drop-after={dropAfter ? 'true' : undefined}
          >
            {(!selection || picked) && (
              <DragHandle
                className='col-start-1 row-start-1'
                id={`move-${item.courseId}`}
                aria-label={
                  selection
                    ? `Move ${selection.size} selected with ${code}`
                    : `Move ${code}`
                }
                {...placement.grip(item.courseId)}
                onKeyDown={(event) => onGripKeyDown(event, item)}
              />
            )}
            <UnstyledButton
              unstyled
              type='button'
              className='group col-start-2 row-start-1 flex min-h-12 min-w-0 cursor-pointer touch-manipulation flex-wrap items-center gap-x-2 gap-y-0.5 rounded-sm border-0 bg-transparent p-0 text-left [font:inherit] text-st-ink active:inset-ring-2 active:inset-ring-st-edge'
              aria-pressed={picked}
              onClick={() => select(item.courseId)}
            >
              {selection && (
                <span
                  className='inline-grid size-5 place-items-center rounded-[4px] border border-solid border-st-edge group-aria-pressed:border-st-brand group-aria-pressed:bg-st-brand group-aria-pressed:text-st-on-brand'
                  aria-hidden
                >
                  {picked && <IconCheck size={16} />}
                </span>
              )}
              <strong className='text-base text-st-brand'>{code}</strong>
              <span
                className={`inline-flex items-center gap-1 text-[0.8125rem] font-[650] ${item.completed ? 'text-st-brand' : 'text-st-muted'}`}
              >
                {item.completed ? (
                  <IconCheck
                    className='rounded-full bg-st-brand text-st-on-brand'
                    size={16}
                    aria-hidden
                  />
                ) : (
                  <IconCalendar size={16} aria-hidden />
                )}
                {item.completed ? 'Completed' : 'Planned'}
              </span>
              <span className='basis-full text-[0.9375rem] leading-5 font-[550]'>
                {title}
              </span>
              <span className='basis-full text-sm/normal text-st-muted'>
                {credits} credits · {courseHours(workloads[item.courseId])} ·{' '}
                {group?.label ?? 'Not counted toward this track'}
              </span>
            </UnstyledButton>
            {!selection && (
              <div className='col-start-2 flex flex-wrap items-center gap-1 [&_button]:min-h-11 [&_button]:px-2 [&_button:first-child]:border-st-edge'>
                <PlanButton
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
                </PlanButton>
                <PlanButton
                  id={`edit-${item.courseId}`}
                  aria-label={`Edit: ${code}`}
                  onClick={() => select(item.courseId)}
                >
                  Edit
                </PlanButton>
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
  const { courseId, preferred, plan, workloads, change, placement } = editor;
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
  const summaries = plannerSeasons.map(({ code, starts, theme }) => {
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
  const dragged = dragging ? catalog[dragging.courseId] : undefined;

  return (
    <>
      {selection ? (
        <p className='m-0 mb-2 text-sm/normal text-st-muted print:hidden'>
          Select courses here or in Explore. Drag a handle or choose Place.
        </p>
      ) : (
        !courseId &&
        summaries.some(({ actual }) => actual?.items.length) && (
          <p className='m-0 mb-2 text-sm/normal text-st-muted print:hidden'>
            Drag the handle or select a course to move it.
          </p>
        )
      )}
      <div
        className='grid grid-cols-1 gap-3 lg:grid-cols-3 print:hidden'
        data-dragging={dragging ? 'true' : undefined}
      >
        {summaries.map(
          ({
            term,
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
            const heading = (
              <h3
                className='m-0 text-base leading-6 font-bold text-(color:--season)'
                id={`term-${term}`}
                tabIndex={-1}
              >
                {label}
              </h3>
            );
            const breakButton = study &&
              !selection &&
              !courseId &&
              !actual?.items.length && (
                <PlanButton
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
                </PlanButton>
              );
            if (off)
              return (
                <section
                  key={term}
                  aria-labelledby={`term-${term}`}
                  className={`${lane} ${theme} bg-st-subtle`}
                >
                  <div className={seasonHeader}>
                    {heading}
                    <strong className='text-sm text-st-muted'>
                      Semester off
                    </strong>
                  </div>
                  {breakButton || (
                    <p className='m-0 text-sm/normal text-st-muted'>
                      Reopen this semester before placing courses.
                    </p>
                  )}
                </section>
              );
            const here = !!courseId && proposed === plan;
            const others = items.filter((item) => item.courseId !== courseId);
            const room =
              hours === null ? null : Math.round((target - hours) * 10) / 10;
            const price = semester?.total;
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
                className={`${lane} ${theme} group bg-st-surface data-[selected=true]:ring-2 data-[selected=true]:ring-st-brand data-[drop-target=true]:ring-2 data-[drop-target=true]:ring-st-gold!`}
                data-selected={chosen}
                data-term={term}
                data-drop-target={dropTarget ? 'true' : undefined}
              >
                <div>
                  <div className={seasonHeader}>
                    {heading}
                    {courseId && chosen && (
                      <strong className='inline-flex items-center gap-1 text-[0.8125rem] text-st-brand'>
                        <IconCheck size={16} aria-hidden /> Selected term
                      </strong>
                    )}
                    <span
                      className='text-[0.8125rem] font-semibold text-st-brand empty:sr-only'
                      aria-live='polite'
                    >
                      {dropTarget && dragging
                        ? samePlace
                          ? 'Same place'
                          : selection
                            ? `Drop ${selection.size} here · Position ${1 + (dragging.target?.index ?? 0)}`
                            : `Drop ${dragged?.code ?? 'course'} here`
                        : ''}
                    </span>
                  </div>
                  <p className='m-0 text-[0.8125rem] text-st-muted'>
                    Starts in {starts} · {semester?.credits ?? 0} credits
                  </p>
                  <div className='mt-2'>
                    <div className={metric}>
                      <strong className={mainFigure}>{workload}</strong>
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
                      <LaneMeter
                        value={hours}
                        maximum={scale}
                        target={target}
                      />
                    )}
                    {residency && (
                      <>
                        <div className={metric}>
                          <span>Term cost</span>
                          <strong className={mainFigure}>
                            {!semester
                              ? 'No courses'
                              : price == null
                                ? 'Estimate unavailable'
                                : `Estimated ${money(price)}`}
                          </strong>
                        </div>
                        <LaneMeter value={price ?? null} maximum={costScale} />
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
                <div className='min-w-0'>
                  {courseId ? (
                    <p className='m-0 text-sm/normal text-st-muted'>
                      {others.length
                        ? `With ${others.map(({ courseId }) => catalog[courseId].code).join(', ')}`
                        : 'No other courses'}
                    </p>
                  ) : laneItems.length > 0 ? (
                    <CourseRows
                      {...editor}
                      onGripKeyDown={gripKeyDown}
                      items={laneItems}
                      dropIndex={markerIndex}
                    />
                  ) : (
                    <p className='m-0 flex min-h-14 items-center rounded-lg border border-dashed border-st-line px-3 py-2 text-sm/normal text-st-muted group-data-[drop-target=true]:border-st-gold group-data-[drop-target=true]:bg-st-subtle group-data-[drop-target=true]:text-st-brand'>
                      No courses yet
                    </p>
                  )}
                </div>
                <div
                  className={`${actions} text-center [&_button]:min-h-11 [&_button]:w-full [&_button:first-child]:border-st-edge ${courseId ? 'mt-auto' : ''}`}
                >
                  {courseId ? (
                    <PlanButton
                      primary
                      disabled={here}
                      onClick={() => apply(proposed, term)}
                    >
                      {here
                        ? 'Already here'
                        : `${moving ? 'Move' : 'Add'} to ${label}`}
                    </PlanButton>
                  ) : (
                    <PlanButton
                      aria-pressed={chosen}
                      onClick={() => browse(term)}
                    >
                      {chosen && <IconCheck size={18} aria-hidden />}
                      {chosen ? 'Choosing for' : 'Find courses for'} {label}
                    </PlanButton>
                  )}
                  {breakButton}
                </div>
              </section>
            );
          },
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
        <p className={feedback} aria-live='polite'>
          {notice}
        </p>
      )}
    </>
  );
}

export function PrintablePlan({
  study,
  estimate,
  residency,
  workloads,
}: Pick<Props, 'study' | 'estimate' | 'residency' | 'workloads'>) {
  return (
    <div className={printOnly} aria-hidden='true'>
      {study?.skipSummers && (
        <p className='m-0'>
          Summers off
          {study.openSummers &&
            ` except ${study.openSummers.map(getTermLabel).join(', ')}`}
        </p>
      )}
      {study && study.breaks.length > 0 && (
        <p className='m-0'>
          Semesters off: {study.breaks.map(getTermLabel).join(', ')}
        </p>
      )}
      {estimate.semesters.map(({ term, items, total, credits }) => (
        <section className='break-inside-avoid' key={term}>
          <strong>
            {getTermLabel(term)} · {credits} credits
            {residency &&
              ` · ${total == null ? 'Estimate unavailable' : money(total)}`}
          </strong>
          {items.map(({ courseId, completed }) => (
            <p className='m-0' key={courseId}>
              {catalog[courseId].code} {catalog[courseId].title} ·{' '}
              {completed ? 'Completed' : 'Planned'} ·{' '}
              {courseHours(workloads[courseId])}
            </p>
          ))}
        </section>
      ))}
    </div>
  );
}
