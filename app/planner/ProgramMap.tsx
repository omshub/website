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
import tools from '@/components/StudentTools.module.css';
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
import ScheduleDialog, { type CalendarSelection } from './ScheduleDialog';
import SemesterCell, { seasonHeaders, type CellAction } from './SemesterCell';
import type { Placement } from './usePlacement';
import styles from './planner.module.css';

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
    <section className={styles.map} aria-label='Program timeline'>
      <div className={styles.mapHeader}>
        <div className={styles.timelineHeading}>
          <div>
            <h2 id='semesters' tabIndex={-1} className={tools.sectionTitle}>
              Semester plan
            </h2>
            <p className={styles.caption}>
              {completed} of {total} courses complete · {matched - completed}{' '}
              planned · {remaining} to place
            </p>
          </div>
          <button
            type='button'
            onClick={() => document.getElementById('requirements')?.focus()}
          >
            <IconListCheck aria-hidden size={18} /> Requirements
          </button>
          <button type='button' className={styles.find} onClick={browse}>
            Find a course
          </button>
        </div>
        <div
          className={styles.mapSummary}
          aria-live='polite'
          aria-atomic='true'
        >
          {finish && (
            <div className={styles.mapStats}>
              <span>
                <b>
                  {matched}
                  <small> / {total}</small>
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
          <h3 className={styles.mapFinish}>
            <IconSchool size={30} aria-hidden />
            <span>
              {remaining ? 'Estimated finish' : 'Requirements covered'}:{' '}
              <strong>
                {finish ? getTermLabel(finish) : 'Beyond Fall 2099'}
              </strong>
            </span>
          </h3>
        </div>
      </div>
      <p className={change ? styles.printOnly : styles.caption}>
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
        <p className={styles.caption}>
          Use a browser plan to set your start, pace and semesters off.
        </p>
      )}
      <div className={styles.calendar}>
        <div className={styles.mapBar}>
          <div
            className={styles.viewMode}
            role='group'
            aria-label='Timeline view'
          >
            <button
              type='button'
              aria-pressed={!detailed}
              onClick={() => setDetailed(false)}
            >
              <IconLayoutGrid size={16} aria-hidden /> Compact
            </button>
            <button
              type='button'
              aria-pressed={detailed}
              onClick={() => setDetailed(true)}
            >
              <IconList size={17} aria-hidden /> Detailed
            </button>
          </div>
          {change && (
            <>
              <button
                type='button'
                role='switch'
                className={styles.skip}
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
                <span aria-hidden /> Skip summers
              </button>
              <div className={styles.actions}>
                <button
                  type='button'
                  aria-pressed={mode === 'loads'}
                  onClick={() => setMode(mode === 'loads' ? 'view' : 'loads')}
                >
                  {mode === 'loads'
                    ? 'Done editing loads'
                    : 'Edit course loads'}
                </button>
                <button
                  type='button'
                  aria-pressed={mode === 'breaks'}
                  onClick={() => setMode(mode === 'breaks' ? 'view' : 'breaks')}
                >
                  {mode === 'breaks' ? 'Done editing breaks' : 'Edit breaks'}
                </button>
              </div>
            </>
          )}
          <div className={styles.mapActions}>
            <button type='button' disabled={!undo} onClick={undo}>
              <IconArrowBackUp size={18} aria-hidden /> Undo
            </button>
            <button type='button' disabled={!nextYear} onClick={addYear}>
              <IconPlus size={17} aria-hidden /> Add year
            </button>
            {actions && <div className={styles.mapShare}>{actions}</div>}
          </div>
        </div>
        {failedPlan === plan && (
          <p className={styles.notice} role='alert'>
            Cannot reschedule summers without moving past or completed courses
            or going beyond Fall 2099.
          </p>
        )}
        {change && mode === 'breaks' && (
          <div className={styles.mapBar}>
            <p className={styles.caption}>
              Select an open term to take it off, or an off term to reopen it.
              Move courses first.
            </p>
            {available.length > 0 && (
              <button
                type='button'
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
              </button>
            )}
          </div>
        )}
        {change && mode === 'loads' && (
          <div className={styles.mapBar}>
            <p className={styles.caption}>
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
        <div className={styles.grid}>
          <div className={styles.mapRow}>
            <strong>Year</strong>
            {seasonHeaders.map(({ label, icon: Icon, theme }) => (
              <strong key={label} className={theme}>
                <Icon size={18} aria-hidden /> {label}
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
                className={styles.mapRow}
                key={value}
                data-current={year === value}
              >
                <button
                  type='button'
                  id={`year-${value}`}
                  aria-label={`${change ? 'Edit' : 'View'} ${value}`}
                  aria-haspopup={change ? 'dialog' : undefined}
                  className={styles.mapYear}
                  onClick={(event) => yearAction(event.currentTarget)}
                >
                  {value}
                  {change && <IconChevronDown size={14} aria-hidden />}
                </button>
                {off && change && mode === 'view' ? (
                  <button
                    type='button'
                    className={styles.yearBreak}
                    aria-label={`Full year off, ${value}`}
                    aria-haspopup='dialog'
                    onClick={(event) => yearAction(event.currentTarget)}
                  >
                    <IconMoon size={18} aria-hidden />
                    Full year off <span>Spring, summer and fall</span>
                  </button>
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
        <div className={styles.mapFooter}>
          {nextYear && (
            <button type='button' onClick={addYear}>
              <IconPlus size={17} aria-hidden /> Add {nextYear}
            </button>
          )}
          <p className={styles.caption}>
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
      <p className={styles.caption}>
        <b>Open</b> leaves room for a course. <b>Off</b> reserves a break. “To
        place” shows projected spots, not scheduled courses. Estimates cover
        requirements, not graduation or registration.
      </p>
      {plan.items.some((item) => item.term < current && !item.completed) && (
        <p>
          Past planned courses still count in this estimate. Mark them complete
          or move them.
        </p>
      )}
      {plan.items.some((item) => item.term < start) && (
        <p>
          Courses before your start still count toward eligible requirements.
        </p>
      )}
      {progress.warnings.length > 0 && (
        <p>
          Check Requirements for overlaps, uncounted courses or practicum rules.
        </p>
      )}
      {result.longBreak && (
        <p>
          Three consecutive semesters off, including summer, generally require{' '}
          <a href='https://catalog.gatech.edu/rules/8/'>readmission</a> unless
          an exception such as approved leave applies.
        </p>
      )}
      {result.longSpan && (
        <p>
          This span exceeds the{' '}
          <a href='https://catalog.gatech.edu/academics/graduate/masters-degree-info/'>
            six-year master’s degree limit
          </a>
          . Check your dates with an advisor.
        </p>
      )}
      <details>
        <summary>How the estimate works</summary>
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
