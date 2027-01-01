import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import ProgramMap from './ProgramMap';
import {
  firstPlacement,
  isOff,
  studySettings,
  terms,
  years,
  type Study,
} from './_lib/study';
import type { TuitionSchedule } from '@/lib/studentResources';
import { programs as labels, residencies } from '../costs/format';
import type { Residency } from '../costs/pricing';
import { getTermLabel } from '../schedule/_lib/semesters';
import { getProgress, programs, type Plan } from './_lib';
import { courseHours, type Workloads } from './_lib/workload';
import { catalog } from './storage';
import { CreditKey, Requirements } from './Requirements';
import { Timeline, semesterChoices } from './Timeline';
import { place } from './_lib/placement';
import { usePlacement } from './usePlacement';
import CoursePicker from './CoursePicker';
import PlanCost, { pricePlan } from './PlanCost';
import styles from './planner.module.css';

const startOptions = terms.map((term) => (
  <option key={term} value={term}>
    {getTermLabel(term)}
  </option>
));

export type PlannerData = {
  schedule: TuitionSchedule | null;
  workloads?: Workloads;
};

type Props = PlannerData & {
  plan: Plan;
  browserPlan: boolean;
  update: (next: Plan) => void;
  switchProgram?: (id: Plan['program']) => void;
  actions?: ReactNode;
};

function focusAtTop(element: HTMLElement | null) {
  if (!element) return;
  element.focus({ preventScroll: true });
  element.scrollIntoView({ block: 'start' });
}

export default function Worksheet(props: Props) {
  const [residency, setResidency] = useState<Residency>();
  return (
    <ProgramPlan
      key={props.plan.program}
      {...props}
      {...{ residency, setResidency }}
    />
  );
}

function ProgramPlan({
  plan,
  browserPlan,
  schedule,
  workloads = {},
  update,
  switchProgram,
  actions,
  residency,
  setResidency,
}: Props & {
  residency?: Residency;
  setResidency: (value?: Residency) => void;
}) {
  const program = programs[plan.program];
  const track = program.tracks.find(({ id }) => id === plan.track);
  const progress = useMemo(() => getProgress(plan), [plan]);
  const estimate = useMemo(
    () => pricePlan(plan, schedule, residency),
    [plan, schedule, residency],
  );
  const [calendar] = useState(() => semesterChoices(new Date(), schedule));
  const study = useMemo(
    () => studySettings(plan, calendar.initial),
    [plan, calendar],
  );
  const [year, setYear] = useState(() =>
    (firstPlacement(plan) || study.start).slice(0, 4),
  );
  const [jumpTo, setJumpTo] = useState('');
  useEffect(() => {
    if (jumpTo) {
      focusAtTop(document.getElementById(`term-${jumpTo}`));
      setJumpTo('');
    }
  }, [jumpTo]);
  const [previous, setPrevious] = useState<Plan>();
  const [message, setMessage] = useState('');
  const [preferred, setPreferred] = useState('');
  const [courseId, setCourseId] = useState('');
  const course = catalog[courseId];
  const existing = plan.items.find((item) => item.courseId === courseId);
  const target = plan.target ?? 25;
  const search = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const returnTo = useRef<HTMLElement | string | null>(null);
  const siblings = existing
    ? plan.items.filter((item) => item.term === existing.term)
    : [];
  const position = existing
    ? siblings.findIndex((item) => item.courseId === existing.courseId)
    : -1;

  useEffect(() => {
    if (courseId) focusAtTop(heading.current);
    else if (typeof returnTo.current === 'string')
      document.getElementById(returnTo.current)?.focus();
    else returnTo.current?.focus();
    returnTo.current = null;
  }, [courseId]);

  function change(next: Plan, announcement: string) {
    if (next === plan) return;
    if (isOff(next.study, preferred)) setPreferred('');
    setPrevious(plan);
    const preserveStart =
      browserPlan &&
      !next.study &&
      next.items !== plan.items &&
      studySettings(next, calendar.initial).start !== study.start;
    update(preserveStart ? { ...next, study } : next);
    setMessage(announcement);
  }

  function select(id: string) {
    const item = plan.items.find((entry) => entry.courseId === id);
    if (item && !preferred) setYear(item.term.slice(0, 4));
    setCourseId(id);
    setMessage('');
    if (id === courseId) focusAtTop(heading.current);
  }

  const placement = usePlacement(plan, year, change, select, (destination) => {
    changeYear(destination);
    setCourseId('');
  });
  const choose = placement.selection ? placement.toggle : select;

  function selectCourses(button: HTMLButtonElement) {
    if (placement.selection) {
      placement.clear();
      return;
    }
    setCourseId('');
    setMessage('');
    placement.start(button);
  }

  function browse(term = '') {
    setPreferred(term);
    focusAtTop(search.current);
  }

  function close(destination: HTMLElement | string | null) {
    returnTo.current = destination;
    setCourseId('');
    setPreferred('');
  }

  function cancel() {
    close(existing ? `edit-${courseId}` : search.current);
  }

  function changeYear(next: string) {
    setYear(next);
    setPreferred('');
  }

  function editStudy(next: Study, announcement: string) {
    if (study.start !== next.start) changeYear(next.start.slice(0, 4));
    change({ ...plan, study: next }, announcement);
  }

  function undo() {
    if (!previous) return;
    close(null);
    placement.clear();
    update(previous);
    setPrevious(undefined);
    setMessage('Last change undone.');
    document.getElementById('semesters')?.focus({ preventScroll: true });
  }

  function setTarget(value: number) {
    if (value !== target)
      change(
        { ...plan, target: value },
        `Weekly target set to ${value} hours.`,
      );
  }

  function moveWithin(direction: -1 | 1) {
    if (!existing || !course) return;
    const next = place(
      plan,
      new Set([existing.courseId]),
      { term: existing.term, index: position + direction },
      year,
    );
    if (next === plan) return;
    change(
      next,
      `Moved ${course.code} ${direction < 0 ? 'up' : 'down'} in ${getTermLabel(existing.term)}.`,
    );
    heading.current?.focus();
  }

  return (
    <>
      <div className={styles.settings}>
        <div className={styles.pair}>
          {switchProgram ? (
            <label>
              Program
              <select
                value={plan.program}
                onChange={(event) =>
                  switchProgram(labels[event.currentTarget.selectedIndex].value)
                }
              >
                {labels.map(({ value, label }) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <strong>
              {labels.find(({ value }) => value === plan.program)?.label}
            </strong>
          )}
          <label>
            {plan.program === 'cs' ? 'Specialization' : 'Track'}
            <select
              value={plan.track}
              onChange={(event) => {
                close(null);
                change(
                  { ...plan, track: event.currentTarget.value },
                  'Requirements updated. Courses kept.',
                );
              }}
            >
              {program.tracks.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        </div>
        {browserPlan && (
          <div className={styles.mapControls}>
            <label>
              Starting semester
              <select
                value={study.start}
                onChange={(event) => {
                  const start = event.currentTarget.value;
                  editStudy(
                    { ...study, start },
                    `Start set to ${getTermLabel(start)}. Existing courses and breaks kept.`,
                  );
                }}
              >
                {startOptions}
              </select>
            </label>
            <label>
              Study pace
              <select
                value={study.pace}
                onChange={(event) => {
                  const pace = Number(event.currentTarget.value);
                  if (pace === 1 || pace === 2 || pace === 3)
                    editStudy(
                      { ...study, pace },
                      'Study pace updated. Courses kept.',
                    );
                }}
              >
                <option value='1'>1 course / term</option>
                <option value='2'>2 courses / term</option>
                <option value='3'>3 courses / term</option>
              </select>
            </label>
          </div>
        )}
        <CreditKey progress={progress} credits={program.credits} />
      </div>
      <p className={styles.printOnly}>
        {program.name}, {track?.name}
        {residency &&
          `, ${residencies.find((entry) => entry.value === residency)?.label}`}
        {' · '}Weekly target: {target} hours
      </p>
      <section
        aria-labelledby='semesters'
        onKeyDown={(event) => {
          if (
            event.key === 'Escape' &&
            event.target instanceof Node &&
            event.currentTarget.contains(event.target) &&
            course &&
            !placement.choosing
          )
            cancel();
        }}
      >
        <div ref={placement.timeline}>
          <ProgramMap
            {...{
              plan,
              progress,
              study,
              year,
              estimate,
              workloads,
              target,
              placement,
              actions,
            }}
            current={calendar.current}
            change={browserPlan ? change : undefined}
            undo={previous ? undo : undefined}
            browse={() => browse()}
            jump={(term) => {
              changeYear(term.slice(0, 4));
              setJumpTo(term);
            }}
          />
          <div className={styles.controls}>
            <div className={styles.step}>
              <button
                type='button'
                aria-label='Previous year'
                disabled={year === years[0]}
                onClick={() => changeYear(years[years.indexOf(year) - 1])}
              >
                ‹
              </button>
              <select
                aria-label='Plan year'
                value={year}
                onChange={(event) => changeYear(event.currentTarget.value)}
              >
                {years.map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
              <button
                type='button'
                aria-label='Next year'
                disabled={year === years.at(-1)}
                onClick={() => changeYear(years[years.indexOf(year) + 1])}
              >
                ›
              </button>
            </div>
            <div className={styles.target}>
              <label htmlFor='hours'>Weekly target</label>
              <div className={styles.step}>
                <button
                  type='button'
                  aria-label='Decrease weekly target'
                  disabled={target <= 1}
                  onClick={() => setTarget(Math.max(1, target - 5))}
                >
                  −
                </button>
                <input
                  key={target}
                  id='hours'
                  type='number'
                  min='1'
                  max='168'
                  defaultValue={target}
                  inputMode='numeric'
                  autoComplete='off'
                  onBlur={({ currentTarget }) => {
                    if (currentTarget.value && currentTarget.validity.valid)
                      setTarget(currentTarget.valueAsNumber);
                    else {
                      currentTarget.value = String(target);
                      setMessage('Use a whole number from 1 to 168 hours.');
                    }
                  }}
                  onKeyDown={({ key, currentTarget }) => {
                    if (key === 'Enter') currentTarget.blur();
                    if (key === 'Escape') currentTarget.value = String(target);
                  }}
                />{' '}
                h
                <button
                  type='button'
                  aria-label='Increase weekly target'
                  disabled={target >= 168}
                  onClick={() => setTarget(Math.min(168, target + 5))}
                >
                  +
                </button>
              </div>
            </div>
            {Boolean(schedule?.terms.length) && (
              <label className={styles.residency}>
                Residency for estimates
                <select
                  name='residency'
                  autoComplete='off'
                  value={residency ?? ''}
                  onChange={(event) =>
                    setResidency(
                      residencies[event.currentTarget.selectedIndex - 1]?.value,
                    )
                  }
                >
                  <option value=''>No estimates</option>
                  {residencies.map(({ label, value }) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <p className={styles.feedback} role='status' aria-atomic='true'>
            {message}
          </p>
          <div className={styles.intro}>
            <h3 ref={heading} tabIndex={-1}>
              {course
                ? `Compare ${course.code} · ${course.title}`
                : `My ${year} plan`}
            </h3>
            {course ? (
              <>
                <p>
                  {course.credits} credits · {courseHours(workloads[courseId])}
                  {existing && ` · Currently in ${getTermLabel(existing.term)}`}
                </p>
                {!residency && (
                  <p className={styles.caption}>
                    {schedule?.terms.length
                      ? 'Choose residency above to compare costs.'
                      : 'Pricing unavailable.'}
                  </p>
                )}
                <div className={styles.actions}>
                  <button type='button' onClick={cancel}>
                    Cancel comparison
                  </button>
                  <button
                    type='button'
                    aria-haspopup='dialog'
                    onClick={(event) =>
                      placement.setChoosing(event.currentTarget)
                    }
                  >
                    Choose exact position
                  </button>
                  {existing && (
                    <>
                      <button
                        type='button'
                        disabled={position <= 0}
                        aria-label={`Move ${course.code} up in ${getTermLabel(existing.term)}`}
                        onClick={() => moveWithin(-1)}
                      >
                        Move up
                      </button>
                      <button
                        type='button'
                        disabled={position >= siblings.length - 1}
                        aria-label={`Move ${course.code} down in ${getTermLabel(existing.term)}`}
                        onClick={() => moveWithin(1)}
                      >
                        Move down
                      </button>
                      <button
                        type='button'
                        onClick={() => {
                          change(
                            {
                              ...plan,
                              items: plan.items.filter(
                                (item) => item !== existing,
                              ),
                            },
                            `Removed ${course.code}.`,
                          );
                          close(heading.current);
                        }}
                      >
                        Remove course
                      </button>
                    </>
                  )}
                </div>
              </>
            ) : (
              <div className={styles.actions}>
                <button
                  type='button'
                  aria-pressed={!!placement.selection}
                  onClick={(event) => selectCourses(event.currentTarget)}
                >
                  Select courses
                </button>
                <button type='button' onClick={() => browse()}>
                  Explore courses
                </button>
              </div>
            )}
          </div>
          <Timeline
            {...{
              plan,
              progress,
              year,
              estimate,
              courseId,
              preferred,
              schedule,
              residency,
              workloads,
              target,
              change,
              select: choose,
              placement,
            }}
            study={browserPlan ? study : undefined}
            browse={browse}
            apply={(next, term) => {
              change(
                next,
                `${existing ? 'Moved' : 'Added'} ${course.code} to ${getTermLabel(term)}.`,
              );
              close(heading.current);
            }}
          />
        </div>
        <p className={styles.caption}>
          Weekly hours are student averages, not guarantees. Check the{' '}
          <a href='/schedule'>schedule</a> for offerings and{' '}
          <a href='/costs'>costs</a> for published rates.
        </p>
        <PlanCost
          estimate={estimate}
          available={!!schedule?.terms.length}
          residency={residency}
        />
        <div className={styles.tools}>
          <button type='button' onClick={() => window.print()}>
            Print plan
          </button>
          {plan.items.length > 0 && (
            <button
              type='button'
              onClick={() => {
                if (
                  window.confirm(
                    'Remove every scheduled course from this program? Your other programs and shortlist will not change.',
                  )
                ) {
                  close(null);
                  change(
                    { ...plan, items: [] },
                    'Courses cleared for this program.',
                  );
                  search.current?.focus();
                }
              }}
            >
              Clear plan
            </button>
          )}
        </div>
      </section>
      <CoursePicker
        key={plan.track}
        {...{
          plan,
          progress,
          change,
          search,
          select: choose,
          placement,
          selectCourses,
          courseId,
          preferred,
          workloads,
        }}
        clearPreferred={() => setPreferred('')}
      />
      <Requirements plan={plan} progress={progress} choose={choose} />
    </>
  );
}
