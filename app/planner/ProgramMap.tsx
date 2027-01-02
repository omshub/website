import { UnstyledButton } from '@mantine/core';
import {
  IconArrowBackUp,
  IconChevronDown,
  IconLayoutGrid,
  IconList,
  IconListCheck,
  IconMoon,
  IconPlus,
  IconSchool,
} from '@tabler/icons-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { studentTools as tools } from '@/components/studentTools';
import { getTermLabel } from '../schedule/_lib/semesters';
import type { Plan, Progress } from './_lib';
import { scheduleEdit } from './_lib/scheduleEdit';
import {
  isOff,
  project,
  seasons,
  terms,
  toggleBreak,
  years,
  type Study,
} from './_lib/study';
import { studyLoad, type Workloads } from './_lib/workload';
import CoursePattern from './CoursePattern';
import type { Estimate } from './PlanCost';
import {
  actions as buttonRow,
  notice,
  PlanButton,
  printOnly,
} from './PlannerControls';
import ScheduleDialog, { type CalendarSelection } from './ScheduleDialog';
import SemesterCell, { seasonHeaders, type CellAction } from './SemesterCell';
import type { Placement } from './usePlacement';

const caption = 'm-0 text-st-muted print:hidden';
const bar =
  'flex flex-wrap items-center gap-2 px-4 py-2 max-[65rem]:justify-between max-[65rem]:gap-1 max-md:px-2 max-md:py-1.5 [&_button]:min-h-11 max-[65rem]:[&_button]:px-2 max-[65rem]:[&_button]:text-[0.8125rem] max-[38rem]:[&_button]:min-h-[42px] max-[38rem]:[&_button]:gap-1 max-[38rem]:[&_button]:px-1.5 max-[23rem]:[&_button]:px-1 max-[23rem]:[&_button]:text-xs';
const viewButton =
  'min-h-[38px]! text-st-muted! aria-pressed:border-transparent! aria-pressed:bg-st-surface! aria-pressed:shadow-[0_1px_4px_#001d3424] max-[38rem]:min-h-9!';
const actionButton = 'disabled:bg-transparent! disabled:opacity-65';
const yearRow =
  'grid grid-cols-[clamp(4.25rem,9vw,6.5rem)_repeat(3,minmax(0,1fr))] max-[38rem]:grid-cols-3';
const yearButton =
  'inline-flex min-w-0 max-w-full cursor-pointer touch-manipulation items-center justify-center gap-2 rounded-none border-0 px-2 py-2.5 text-center [font-family:inherit] leading-[1.35] hover:bg-st-subtle hover:inset-ring-2 hover:inset-ring-st-link focus-visible:-outline-offset-3! active:inset-ring-2 active:inset-ring-st-edge max-md:text-[0.8125rem]';

export default function ProgramMap({
  plan,
  progress,
  study,
  year,
  current,
  estimate,
  workloads,
  target,
  placement,
  jump,
  change,
  undo,
  browse,
  actions,
}: {
  plan: Plan;
  progress: Progress;
  study: Study;
  year: string;
  current: string;
  estimate: Estimate;
  workloads: Workloads;
  target: number;
  placement: Placement;
  jump: (term: string) => void;
  change?: (plan: Plan, message: string) => void;
  undo?: () => void;
  browse: () => void;
  actions?: ReactNode;
}) {
  const [mode, setMode] = useState<CellAction['kind']>('view');
  const [detailed, setDetailed] = useState(false);
  const [through, setThrough] = useState('');
  const [selection, setSelection] = useState<CalendarSelection>();
  const [failedPlan, setFailedPlan] = useState<Plan>();
  const origin = useRef<{ button: HTMLButtonElement; year: string } | null>(
    null,
  );
  useEffect(() => {
    if (through) document.getElementById(`year-${through}`)?.focus();
  }, [through]);
  useEffect(() => {
    if (selection || !origin.current) return;
    const { button, year } = origin.current;
    origin.current = null;
    const fallback =
      document.getElementById(`year-${year}`) ??
      document.getElementById('semesters');
    (button.isConnected ? button : fallback)?.focus();
  }, [selection]);
  const { start, pace, breaks, targets } = study;
  const targetTerms = Object.keys(targets ?? {});
  const result = useMemo(
    () => project(plan, progress, study, current),
    [plan, progress, study, current],
  );
  const { projected, finish, completed, matched, total, remaining, active } =
    result;
  const semesters = new Map(
    estimate.semesters.map((semester) => [semester.term, semester]),
  );
  const first = estimate.semesters[0]?.term;
  const begin = first && first < start ? first : start;
  const span =
    finish && Number(finish.slice(0, 4)) - Number(begin.slice(0, 4)) + 1;
  let breaksTaken = 0;
  if (finish) {
    for (const term of terms) {
      if (term > finish) break;
      if (term >= begin && isOff(study, term)) breaksTaken++;
    }
  }

  let firstYear = year;
  let lastYear = through > year ? through : year;
  for (const term of [
    start,
    ...semesters.keys(),
    ...projected.keys(),
    ...breaks,
    ...targetTerms,
    ...(study.openSummers ?? []),
  ]) {
    const value = term.slice(0, 4);
    if (value < firstYear) firstYear = value;
    if (value > lastYear) lastYear = value;
  }
  const limit = years.indexOf(lastYear) + 1;
  const rows = years.slice(years.indexOf(firstYear), limit);
  const nextYear = years[limit];

  function edit(next: Study, message: string) {
    change?.({ ...plan, study: next }, message);
  }

  function setCount(term: string, value: number) {
    const counts = { ...targets };
    if (value === 1 || value === 2 || value === 3) counts[term] = value;
    else delete counts[term];
    const next = { ...study };
    if (Object.keys(counts).length) next.targets = counts;
    else delete next.targets;
    edit(
      next,
      `${getTermLabel(term)} course goal: ${value || `Auto (${pace})`}. Courses kept.`,
    );
  }

  function toggle(term: string) {
    const next = toggleBreak(plan, study, term);
    if (next !== plan)
      change?.(
        next,
        `${getTermLabel(term)} ${isOff(study, term) ? 'reopened' : 'marked off'}.`,
      );
  }

  function open(selection: CalendarSelection, button: HTMLButtonElement) {
    origin.current = {
      button,
      year:
        selection.kind === 'term' ? selection.term.slice(0, 4) : selection.year,
    };
    setSelection(selection);
  }

  const { dragging } = placement;
  const drop =
    dragging?.target && !semesters.has(dragging.target.term)
      ? studyLoad(
          Array.from(dragging.ids, (courseId) => ({ courseId })),
          workloads,
        ).label
      : undefined;
  const action: CellAction =
    dragging || !change
      ? { kind: 'view' }
      : mode === 'loads'
        ? { kind: mode, setCount }
        : mode === 'breaks'
          ? { kind: mode, toggle }
          : {
              kind: 'view',
              edit: (term, button) => open({ kind: 'term', term }, button),
            };
  const available =
    mode === 'breaks'
      ? rows
          .map((value) => `${value}05`)
          .filter(
            (term) =>
              term >= result.from &&
              !semesters.has(term) &&
              !isOff(study, term),
          )
      : [];

  function addYear() {
    if (nextYear) setThrough(nextYear);
  }

  return (
    <section
      className={`${tools.scope} mb-4 grid grid-cols-1 gap-2 border-0 border-b border-solid border-st-line pb-4 text-sm/normal wrap-anywhere tabular-nums [&_a]:text-st-link [&_a]:underline-offset-[0.18em] [&_svg]:flex-none print:[&_svg]:hidden`}
      aria-label='Program timeline'
    >
      <div className='flex flex-wrap items-center justify-between gap-2 max-[65rem]:gap-1'>
        <div className='flex flex-wrap items-center justify-between gap-1 max-[38rem]:w-full max-[38rem]:gap-0'>
          <div className='max-[38rem]:basis-full'>
            <h2
              id='semesters'
              tabIndex={-1}
              className={`${tools.sectionTitle} print:break-after-avoid`}
            >
              Semester plan
            </h2>
            <p className={`${caption} text-[0.8125rem]`}>
              {completed} of {total} courses complete · {matched - completed}{' '}
              planned · {remaining} to place
            </p>
          </div>
          <PlanButton
            className='px-2!'
            onClick={() => document.getElementById('requirements')?.focus()}
          >
            <IconListCheck aria-hidden size={18} /> Requirements
          </PlanButton>
          <PlanButton className='px-2! min-[65rem]:hidden' onClick={browse}>
            Find a course
          </PlanButton>
        </div>
        <div
          className='flex flex-wrap items-center justify-between gap-[clamp(1rem,4vw,4rem)] max-[65rem]:flex-[1_1_36rem] max-[65rem]:gap-2'
          aria-live='polite'
          aria-atomic='true'
        >
          {finish && (
            <div className='flex flex-wrap items-center gap-[clamp(0.625rem,2vw,1.625rem)] text-[0.8125rem] text-st-muted max-md:flex-1 max-md:justify-between max-md:gap-1.5 max-[38rem]:basis-full max-[38rem]:text-xs md:[&>span+span]:border-0 md:[&>span+span]:border-l md:[&>span+span]:border-solid md:[&>span+span]:border-st-line md:[&>span+span]:pl-[clamp(0.625rem,2vw,1.625rem)] [&_b]:block [&_b]:text-[1.375rem] [&_b]:leading-[1.3] [&_b]:text-st-ink max-md:[&_b]:text-[1.125rem]'>
              <span>
                <b>
                  {matched}
                  <small className='text-sm text-st-muted max-[38rem]:text-xs'>
                    {' '}
                    / {total}
                  </small>
                </b>{' '}
                courses
              </span>
              <span>
                <b>{active}</b> study {active === 1 ? 'term' : 'terms'} left
              </span>
              <span>
                <b>{breaksTaken}</b> {breaksTaken === 1 ? 'term' : 'terms'} off
              </span>
              <span>
                <b>{span}</b> {span === 1 ? 'year' : 'years'}
              </span>
            </div>
          )}
          <h3 className='m-0 flex flex-wrap items-center gap-2 rounded-xl border border-solid border-[color-mix(in_srgb,var(--color-st-gold)_44%,var(--color-st-surface))] bg-[color-mix(in_srgb,var(--color-st-gold)_11%,var(--color-st-surface))] px-4 py-2 text-[0.8125rem] font-[550] text-[light-dark(#774a0b,#ffde9d)] max-md:px-2.5 max-md:py-1.5 max-[38rem]:w-full max-[38rem]:text-right'>
            <IconSchool className='max-md:hidden' size={30} aria-hidden />
            <span>
              {remaining ? 'Estimated finish' : 'Requirements covered'}:{' '}
              <strong className='block font-st-serif text-[1.625rem] leading-[1.2] font-normal text-st-ink max-md:text-[1.25rem] max-[38rem]:ml-1 max-[38rem]:inline'>
                {finish ? getTermLabel(finish) : 'Beyond Fall 2099'}
              </strong>
            </span>
          </h3>
        </div>
      </div>
      <p className={change ? printOnly : caption}>
        Start: {getTermLabel(start)} · Pace: {pace}{' '}
        {pace === 1 ? 'course' : 'courses'} per term
        {targets && (
          <>
            <br />
            Course goals:{' '}
            {targetTerms
              .map(
                (term) =>
                  `${getTermLabel(term)}: ${targets[term]}${isOff(study, term) ? ' (off)' : ''}`,
              )
              .join(' · ')}
          </>
        )}
      </p>
      {!change && (
        <p className={caption}>
          Use a browser plan to set your start, pace and semesters off.
        </p>
      )}
      <div className='min-w-0 rounded-[0.875rem] border border-solid border-st-line bg-st-surface shadow-[0_2px_5px_#00305706] print:hidden'>
        <div className={bar}>
          <div
            className='flex rounded-[0.625rem] bg-st-subtle p-[3px] max-[38rem]:[&_svg]:hidden'
            role='group'
            aria-label='Timeline view'
          >
            <PlanButton
              className={viewButton}
              aria-pressed={!detailed}
              onClick={() => setDetailed(false)}
            >
              <IconLayoutGrid size={16} aria-hidden /> Compact
            </PlanButton>
            <PlanButton
              className={viewButton}
              aria-pressed={detailed}
              onClick={() => setDetailed(true)}
            >
              <IconList size={17} aria-hidden /> Detailed
            </PlanButton>
          </div>
          {change && (
            <>
              <PlanButton
                role='switch'
                className='group text-st-ink!'
                aria-checked={!!study.skipSummers}
                onClick={() => {
                  const skip = !study.skipSummers;
                  const next = scheduleEdit(plan, study, current, {
                    kind: 'summers',
                    skip,
                  });
                  if (!next) return setFailedPlan(plan);
                  setFailedPlan(undefined);
                  change(
                    next,
                    skip ? 'Skipping summers.' : 'Summer study available.',
                  );
                }}
              >
                <span
                  aria-hidden
                  className='box-border flex h-5 w-9 flex-none rounded-full bg-st-edge p-[3px] after:w-3.5 after:rounded-full after:bg-st-on-brand group-aria-checked:justify-end group-aria-checked:bg-st-link'
                />
                Skip summers
              </PlanButton>
              <div
                className={`${buttonRow} max-[38rem]:w-full max-[38rem]:justify-between`}
              >
                <PlanButton
                  aria-pressed={mode === 'loads'}
                  onClick={() => setMode(mode === 'loads' ? 'view' : 'loads')}
                >
                  {mode === 'loads'
                    ? 'Done editing loads'
                    : 'Edit course loads'}
                </PlanButton>
                <PlanButton
                  aria-pressed={mode === 'breaks'}
                  onClick={() => setMode(mode === 'breaks' ? 'view' : 'breaks')}
                >
                  {mode === 'breaks' ? 'Done editing breaks' : 'Edit breaks'}
                </PlanButton>
              </div>
            </>
          )}
          <div className='ml-auto flex flex-wrap items-center gap-2 max-[65rem]:ml-0 max-[38rem]:w-full max-[38rem]:justify-between max-[38rem]:gap-0 max-[23rem]:[&_svg]:hidden'>
            <PlanButton
              className={actionButton}
              disabled={!undo}
              onClick={undo}
            >
              <IconArrowBackUp size={18} aria-hidden /> Undo
            </PlanButton>
            <PlanButton
              className={actionButton}
              disabled={!nextYear}
              onClick={addYear}
            >
              <IconPlus size={17} aria-hidden /> Add year
            </PlanButton>
            {actions && (
              <div className='[&_button]:bg-st-brand [&_button]:text-st-on-brand [&_button:enabled:hover]:bg-st-link'>
                {actions}
              </div>
            )}
          </div>
        </div>
        {failedPlan === plan && (
          <p className={`${notice} mt-0`} role='alert'>
            Cannot reschedule summers without moving past or completed courses
            or going beyond Fall 2099.
          </p>
        )}
        {change && mode === 'breaks' && (
          <div className={bar}>
            <p className='m-0 flex-[1_1_12rem] text-st-muted max-md:basis-full'>
              Select an open term to take it off, or an off term to reopen it.
              Move courses first.
            </p>
            {available.length > 0 && (
              <PlanButton
                onClick={() => {
                  const next = available.reduce(
                    (result, term) =>
                      toggleBreak(result, result.study ?? study, term),
                    plan,
                  );
                  change(
                    next,
                    `${available.length} open summers marked off. Courses kept.`,
                  );
                }}
              >
                Take open summers off through {lastYear}
              </PlanButton>
            )}
          </div>
        )}
        {change && mode === 'loads' && (
          <div className={bar}>
            <p className='m-0 flex-[1_1_12rem] text-st-muted max-md:basis-full'>
              Choose counts in the grid or apply a pattern. Auto follows your
              study pace ({pace}). Other counts stay fixed.
            </p>
            <CoursePattern
              key={start}
              study={study}
              calendar={result}
              forecast={(candidate) =>
                project(plan, progress, candidate, current)
              }
              edit={edit}
            />
          </div>
        )}
        <div className='max-h-[36rem] scroll-pt-11 overflow-auto border-0 border-y border-solid border-st-line'>
          <div
            className={`${yearRow} sticky top-0 z-1 bg-st-subtle max-[38rem]:hidden [&>strong]:flex [&>strong]:items-center [&>strong]:gap-2 [&>strong]:px-4 [&>strong]:py-2.5`}
          >
            <strong className='justify-center font-[550] text-st-muted'>
              Year
            </strong>
            {seasonHeaders.map(({ label, icon: Icon, theme }) => (
              <strong key={label} className={theme}>
                <Icon className='text-(color:--season)' size={18} aria-hidden />{' '}
                {label}
              </strong>
            ))}
          </div>
          {rows.map((value) => {
            const off = seasons.every((code) => isOff(study, value + code));
            const yearAction = (button: HTMLButtonElement) =>
              change
                ? open({ kind: 'year', year: value, off: !off }, button)
                : jump(value + seasons[0]);
            return (
              <div
                className={`${yearRow} group/year border-0 border-t border-solid border-st-line`}
                key={value}
                data-current={year === value}
              >
                <UnstyledButton
                  unstyled
                  type='button'
                  id={`year-${value}`}
                  aria-label={`${change ? 'Edit' : 'View'} ${value}`}
                  aria-haspopup={change ? 'dialog' : undefined}
                  className={`${yearButton} min-h-12 bg-[color-mix(in_srgb,var(--color-st-subtle)_52%,var(--color-st-surface))] text-[0.9375rem] font-bold text-st-ink group-data-[current=true]/year:shadow-[inset_3px_0_var(--color-st-brand)] max-md:gap-1 max-[38rem]:col-span-3 max-[38rem]:min-h-10 max-[38rem]:justify-start max-[38rem]:bg-st-subtle max-[38rem]:px-3 max-[38rem]:py-1.5 max-[38rem]:text-[0.875rem]`}
                  onClick={(event) => yearAction(event.currentTarget)}
                >
                  {value}
                  {change && (
                    <IconChevronDown
                      className='text-st-muted'
                      size={14}
                      aria-hidden
                    />
                  )}
                </UnstyledButton>
                {off && change && mode === 'view' ? (
                  <UnstyledButton
                    unstyled
                    type='button'
                    className={`${yearButton} col-span-3 min-h-15 flex-wrap border-l border-solid border-st-line bg-[color-mix(in_srgb,var(--color-st-subtle)_32%,var(--color-st-surface))] bg-[repeating-linear-gradient(135deg,transparent_0_12px,color-mix(in_srgb,var(--color-st-line)_18%,transparent)_12px_13px)] text-[0.875rem] font-semibold text-st-muted hover:bg-none max-[38rem]:min-h-12 max-[38rem]:border-l-0`}
                    aria-label={`Full year off, ${value}`}
                    aria-haspopup='dialog'
                    onClick={(event) => yearAction(event.currentTarget)}
                  >
                    <IconMoon size={18} aria-hidden />
                    Full year off
                    <span className='text-[0.8125rem] font-normal max-[38rem]:hidden'>
                      Spring, summer and fall
                    </span>
                  </UnstyledButton>
                ) : (
                  seasons.map((code, index) => {
                    const term = value + code;
                    return (
                      <SemesterCell
                        key={term}
                        {...{
                          term,
                          study,
                          workloads,
                          target,
                          detailed,
                          action,
                          jump,
                        }}
                        season={seasonHeaders[index]}
                        semester={semesters.get(term)}
                        forecast={projected.get(term)}
                        excess={-result.capacity(term)}
                        drop={
                          dragging?.target?.term === term ? drop : undefined
                        }
                      />
                    );
                  })
                )}
              </div>
            );
          })}
        </div>
        <div className='flex flex-wrap items-center justify-between gap-2 px-4 py-2 max-md:px-2 max-md:py-1.5 max-[38rem]:flex-col max-[38rem]:gap-0 max-[38rem]:text-center'>
          {nextYear && (
            <PlanButton
              className='min-h-11! max-[65rem]:px-2 max-[65rem]:text-[0.8125rem]'
              onClick={addYear}
            >
              <IconPlus size={17} aria-hidden /> Add {nextYear}
            </PlanButton>
          )}
          <p className={caption}>
            {change && mode === 'view'
              ? 'Select a semester to change its course count or take a break.'
              : 'Choose a semester to view its courses.'}
          </p>
        </div>
      </div>
      {selection && change && (
        <ScheduleDialog
          {...{ selection, plan, study, current, workloads, change, jump }}
          semester={
            selection.kind === 'term'
              ? semesters.get(selection.term)
              : undefined
          }
          close={() => setSelection(undefined)}
        />
      )}
      <p className={caption}>
        <b>Open</b> leaves room for a course. <b>Off</b> reserves a break. “To
        place” shows projected spots, not scheduled courses. Estimates cover
        requirements, not graduation or registration.
      </p>
      {plan.items.some((item) => item.term < current && !item.completed) && (
        <p className='m-0'>
          Past planned courses still count in this estimate. Mark them complete
          or move them.
        </p>
      )}
      {plan.items.some((item) => item.term < start) && (
        <p className='m-0'>
          Courses before your start still count toward eligible requirements.
        </p>
      )}
      {progress.warnings.length > 0 && (
        <p className='m-0'>
          Check Requirements for overlaps, uncounted courses or practicum rules.
        </p>
      )}
      {result.longBreak && (
        <p className='m-0'>
          Three consecutive semesters off, including summer, generally require{' '}
          <a href='https://catalog.gatech.edu/rules/8/'>readmission</a> unless
          an exception such as approved leave applies.
        </p>
      )}
      {result.longSpan && (
        <p className='m-0'>
          This span exceeds the{' '}
          <a href='https://catalog.gatech.edu/academics/graduate/masters-degree-info/'>
            six-year master’s degree limit
          </a>
          . Check your dates with an advisor.
        </p>
      )}
      <details className='print:hidden [&_p]:m-0 [&_p]:max-w-[80ch] [&_p]:text-st-muted'>
        <summary className='cursor-pointer touch-manipulation py-2.5 font-semibold text-st-link hover:bg-st-subtle'>
          How the estimate works
        </summary>
        <p>
          Each matched course fills one requirement slot, regardless of credits.
          Planned courses count once. We fill remaining slots at your pace from
          the later of your start or the current semester, after completed
          terms. A course goal replaces the pace for that semester. Placed
          courses use those spots, even if you go over the goal. Off terms stay
          empty. The estimate stops when requirements are covered, even if you
          have later extras.
        </p>
        {result.practicum && (
          <p>
            We reserve a separate final semester for the practicum. Check
            program prerequisites and permit rules before registering.
          </p>
        )}
        <p>
          Check load limits, offerings, prerequisites and grades with your
          program. Costs and hours only include placed courses.
        </p>
      </details>
    </section>
  );
}
