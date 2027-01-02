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
  'relative flex min-w-0 flex-col rounded-[0.625rem] border-0 border-l-4 border-solid border-l-(color:--season) px-3.5 pt-3 pb-3.5 ring-1 ring-st-line max-[38rem]:px-3 max-[38rem]:pt-2.5 max-[38rem]:pb-3 md:grid md:grid-cols-[18.5rem_minmax(0,1fr)] md:items-start md:gap-x-5';
const seasonHeader = 'flex items-center justify-between gap-2';
const seasonTitle =
  'm-0 font-st-serif text-[1.375rem] leading-[1.2] font-normal text-(color:--season)';
const metric =
  'flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-sm/normal text-st-muted';
const mainFigure = 'text-[1.125rem] tracking-[-0.02em] text-st-ink';

function SeasonArt({ code }: { code: string }) {
  return (
    <svg
      className='h-auto w-10 text-(color:--season)'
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
      className='relative mt-1.5 mb-3 h-1.5 rounded-lg bg-st-subtle data-[overflow=true]:after:absolute data-[overflow=true]:after:inset-y-0 data-[overflow=true]:after:right-0 data-[overflow=true]:after:w-[0.55rem] data-[overflow=true]:after:rounded-r-lg data-[overflow=true]:after:bg-[repeating-linear-gradient(135deg,transparent_0_2px,var(--color-st-ink)_2px_4px)] data-[overflow=true]:after:opacity-75 data-[overflow=true]:after:pointer-events-none'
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
    <div className={`${metric} mb-4`}>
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
    <ul className='relative m-0 grid list-none gap-2 p-0'>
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
            className={`relative grid gap-1 rounded-lg border border-solid border-st-line bg-st-canvas py-2 pr-2.5 pl-1 data-[dragging=true]:border-dashed data-[dragging=true]:opacity-55 data-[picked=true]:bg-st-subtle data-[picked=true]:inset-ring-2 data-[picked=true]:inset-ring-st-brand max-[38rem]:pr-2 md:items-center ${
              selection
                ? 'grid-cols-[3rem_minmax(0,1fr)]'
                : 'grid-cols-[auto_minmax(0,1fr)] md:grid-cols-[auto_minmax(0,1fr)_auto]'
            } ${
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
                className='col-start-1 row-start-1 row-span-2 md:row-span-1'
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
              className={`group col-start-2 row-start-1 flex min-w-0 cursor-pointer touch-manipulation flex-wrap items-center justify-start gap-x-2.5 gap-y-0.5 rounded-none border-0 bg-transparent p-0 text-left [font:inherit] text-st-ink active:inset-ring-2 active:inset-ring-st-edge ${selection ? 'min-h-12' : 'min-h-0'}`}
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
              <strong className='text-[1.0625rem] tracking-[0.02em] text-st-brand'>
                {code}
              </strong>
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
              <span className='basis-full leading-[1.375] font-[550]'>
                {title}
              </span>
              <span className='basis-full text-sm/normal text-st-muted'>
                {credits} credits · {courseHours(workloads[item.courseId])} ·{' '}
                {group?.label ?? 'Not counted toward this track'}
              </span>
            </UnstyledButton>
            {!selection && (
              <div className='col-start-2 flex flex-wrap items-center gap-1 md:col-start-3 md:row-start-1 md:justify-end [&_button]:min-h-10 [&_button]:px-2 [&_button:first-child]:border-st-edge'>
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
        <p className='m-0 mb-2 text-sm/normal text-st-muted print:hidden'>
          Select courses here or in Explore. Drag a handle or choose Place.
        </p>
      ) : (
        !courseId &&
        plan.items.length > 0 && (
          <p className='m-0 mb-2 text-sm/normal text-st-muted print:hidden'>
            Drag the handle or select a course to move it.
          </p>
        )
      )}
      <div
        className='mb-4 grid gap-3 min-[65rem]:grid-cols-1 print:hidden'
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
                <span className='m-0 text-sm/normal text-st-muted'>
                  Move courses first to take this semester off.
                </span>
              ) : (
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
              ));
            if (off)
              return (
                <section
                  key={term}
                  aria-labelledby={`term-${term}`}
                  className={`${lane} ${theme} bg-st-subtle`}
                >
                  <div className={`${seasonHeader} min-w-0 md:row-span-2`}>
                    <h3
                      className={seasonTitle}
                      id={`term-${term}`}
                      tabIndex={-1}
                    >
                      {label}
                    </h3>
                    <SeasonArt code={code} />
                  </div>
                  <div className='mt-1 flex min-w-0 flex-wrap items-center justify-between md:mt-0'>
                    <strong>Semester off</strong>
                    {breakButton || (
                      <p className='m-0'>
                        Reopen this semester before placing courses.
                      </p>
                    )}
                  </div>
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
                <div className='min-w-0 md:row-span-2'>
                  <div className={seasonHeader}>
                    <div>
                      <h3
                        className={seasonTitle}
                        id={`term-${term}`}
                        tabIndex={-1}
                      >
                        {label}
                      </h3>
                      <p className='m-0 mt-0.5 text-[0.8125rem] text-st-muted'>
                        Starts in {starts} · {semester?.credits ?? 0} credits
                      </p>
                      {courseId && chosen && (
                        <strong className='mt-1 inline-flex items-center gap-1 text-[0.8125rem]'>
                          <IconCheck size={16} aria-hidden /> Selected term
                        </strong>
                      )}
                    </div>
                    <SeasonArt code={code} />
                  </div>
                  <span
                    className='block min-h-5 truncate text-[0.8125rem] leading-5 font-[650] text-st-brand'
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
                  <div className='pt-2 pb-2.5'>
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
                          <strong className='text-base text-st-ink'>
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
                <div className='mt-1 min-w-0 md:mt-0'>
                  {courseId ? (
                    <p className='m-0 text-sm/normal text-st-muted'>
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
                    <p className='m-0 flex min-h-14 items-center rounded-lg border border-dashed border-st-line px-3 py-2 text-sm/normal text-st-muted group-data-[drop-target=true]:border-st-gold group-data-[drop-target=true]:bg-st-subtle group-data-[drop-target=true]:text-st-brand'>
                      No courses yet
                    </p>
                  )}
                </div>
                <div className={`${actions} md:mt-1 md:justify-self-start`}>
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
        {!courseId && other.length > 0 && (
          <section
            className='my-6 grid gap-4 print:hidden'
            aria-label='Other planned semesters'
          >
            {other.map(({ term, items }) => {
              const projected = dragEstimate.semesters.find(
                (entry) => entry.term === term,
              );
              const drop = dragging?.target?.term === term;
              return (
                <div
                  className='border-0 border-t border-solid border-st-line pt-4 data-[drop-target=true]:bg-st-subtle data-[drop-target=true]:inset-ring-2 data-[drop-target=true]:inset-ring-st-brand'
                  key={term}
                  data-term={term}
                  data-drop-target={drop || undefined}
                >
                  <h3 className='m-0 font-st-serif text-[1.375rem] leading-[1.2] font-normal'>
                    {getTermLabel(term)}
                  </h3>
                  <p className='mx-0 my-2'>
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
        <p className={feedback} aria-live='polite'>
          {notice}
        </p>
      )}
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
    </>
  );
}
