import { TextInput } from '@mantine/core';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { IconAdjustmentsHorizontal } from '@tabler/icons-react';
import ProgramMap, { type CalendarMode } from './ProgramMap';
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
import { PrintablePlan, Timeline, semesterChoices } from './Timeline';
import { place } from './_lib/placement';
import { usePlacement } from './usePlacement';
import CoursePicker from './CoursePicker';
import PlanCost, { pricePlan } from './PlanCost';
import {
  actions as buttonRow,
  feedback,
  PlanButton,
  PlanLabel,
  PlanSelect,
  printOnly,
} from './PlannerControls';

const stepper =
  'flex items-center gap-2 font-[650] text-st-ink [&_button]:border-st-line [&_button]:p-0 [&_button]:text-[1.375rem]';
const setting = 'min-h-[44px]! w-full ps-1.5! py-1.5! text-base font-[550]';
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
  const [mode, setMode] = useState<CalendarMode>('compact');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [jumpTo, setJumpTo] = useState('');
  useEffect(() => {
    if (jumpTo) {
      const destination = document.getElementById(jumpTo);
      if (jumpTo === 'plan-year') destination?.focus();
      else focusAtTop(destination);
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
    const term = preferred || item?.term;
    if (term) setYear(term.slice(0, 4));
    setMode('courses');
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
    setMode('courses');
    placement.start(button);
  }

  function browse(term = '') {
    setPreferred(term);
    setJumpTo('search-courses');
  }

  function showCalendar(next: CalendarMode) {
    if (next !== 'courses') {
      placement.clear();
      close(null);
    }
    setMode(next);
  }

  function editYear(term?: string) {
    if (term) changeYear(term.slice(0, 4));
    setMode('courses');
    setJumpTo(term ? `term-${term}` : 'course-editor');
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
    if (mode === 'courses' && !placement.drag && !placement.choosing)
      setJumpTo('plan-year');
  }

  function editStudy(next: Study, announcement: string) {
    if (study.start !== next.start) {
      changeYear(next.start.slice(0, 4));
      if (mode === 'courses') showCalendar('compact');
    }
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
      <div className='flex items-center justify-between gap-2 border-0 border-y border-solid border-st-line py-2 text-sm sm:hidden print:hidden'>
        <div className='min-w-0'>
          <strong>
            {labels.find(({ value }) => value === plan.program)?.label} ·{' '}
            {track?.name}
          </strong>
          <p className='m-0 text-xs/normal text-st-muted'>
            {getTermLabel(study.start)} · {study.pace}{' '}
            {study.pace === 1 ? 'course' : 'courses'}/term · {target} h/week
          </p>
        </div>
        <PlanButton
          aria-controls='plan-settings'
          aria-expanded={settingsOpen}
          onClick={() => setSettingsOpen(!settingsOpen)}
          className='shrink-0 px-1!'
        >
          <IconAdjustmentsHorizontal size={18} aria-hidden />
          {settingsOpen ? 'Done' : 'Settings'}
        </PlanButton>
      </div>
      <div
        id='plan-settings'
        className={`mb-2 grid items-center gap-3 border-0 border-y border-solid border-st-line py-2.5 *:min-w-0 max-[38rem]:gap-2 print:block ${settingsOpen ? '' : 'max-sm:hidden'} ${
          browserPlan
            ? 'sm:grid-cols-[minmax(0,1fr)_11rem] sm:max-lg:[&>div:first-child]:col-span-full lg:grid-cols-[minmax(0,1fr)_22rem_11rem]'
            : 'sm:grid-cols-[minmax(0,1fr)_11rem]'
        }`}
      >
        <div className='grid grid-cols-1 gap-3 min-[23rem]:grid-cols-[minmax(6.5rem,1fr)_minmax(0,1.65fr)] min-[38rem]:grid-cols-[minmax(7rem,1fr)_minmax(0,2.5fr)] max-[38rem]:gap-2 print:hidden'>
          {switchProgram ? (
            <PlanLabel>
              Program
              <PlanSelect
                className={setting}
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
              </PlanSelect>
            </PlanLabel>
          ) : (
            <strong>
              {labels.find(({ value }) => value === plan.program)?.label}
            </strong>
          )}
          <PlanLabel>
            {plan.program === 'cs' ? 'Specialization' : 'Track'}
            <PlanSelect
              className={setting}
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
            </PlanSelect>
          </PlanLabel>
        </div>
        {browserPlan && (
          <div className='grid grid-cols-2 gap-3 max-[38rem]:gap-2 max-[23rem]:grid-cols-1 print:hidden'>
            <PlanLabel>
              Starting semester
              <PlanSelect
                className={setting}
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
              </PlanSelect>
            </PlanLabel>
            <PlanLabel>
              Study pace
              <PlanSelect
                className={setting}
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
              </PlanSelect>
            </PlanLabel>
          </div>
        )}
        <div className='grid min-w-0 gap-1 print:hidden'>
          <PlanLabel htmlFor='hours'>Weekly target</PlanLabel>
          <div
            className={`${stepper} gap-1! [&_button]:min-h-11 [&_button]:min-w-10`}
          >
            <PlanButton
              aria-label='Decrease weekly target'
              disabled={target <= 1}
              onClick={() => setTarget(Math.max(1, target - 5))}
            >
              −
            </PlanButton>
            <TextInput
              key={target}
              flex={1}
              miw={0}
              size='md'
              radius='md'
              classNames={{
                input:
                  'min-h-11 appearance-[textfield] px-1! text-center font-[650] [&::-webkit-inner-spin-button]:appearance-none',
              }}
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
            />
            h
            <PlanButton
              aria-label='Increase weekly target'
              disabled={target >= 168}
              onClick={() => setTarget(Math.min(168, target + 5))}
            >
              +
            </PlanButton>
          </div>
        </div>
      </div>
      <p className={printOnly}>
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
          <p className={feedback} role='status' aria-atomic='true'>
            {message}
          </p>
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
            credits={
              <CreditKey progress={progress} credits={program.credits} />
            }
            current={calendar.current}
            change={browserPlan ? change : undefined}
            undo={previous ? undo : undefined}
            mode={mode}
            setMode={showCalendar}
            browse={browse}
            jump={editYear}
          >
            <div className='flex flex-wrap items-center justify-between gap-2'>
              <div
                className={`${stepper} max-[38rem]:w-full max-[38rem]:justify-center!`}
              >
                <PlanButton
                  aria-label='Previous year'
                  disabled={year === years[0]}
                  onClick={() => changeYear(years[years.indexOf(year) - 1])}
                >
                  ‹
                </PlanButton>
                <PlanSelect
                  className='w-28 px-3 text-[1.125rem] font-[550] max-[38rem]:flex-1 max-[38rem]:text-center'
                  id='plan-year'
                  aria-label='Plan year'
                  value={year}
                  onChange={(event) => changeYear(event.currentTarget.value)}
                >
                  {years.map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </PlanSelect>
                <PlanButton
                  aria-label='Next year'
                  disabled={year === years.at(-1)}
                  onClick={() => changeYear(years[years.indexOf(year) + 1])}
                >
                  ›
                </PlanButton>
              </div>
              <PlanButton
                onClick={() => {
                  showCalendar('compact');
                  setJumpTo(`year-${year}`);
                }}
              >
                Close editor
              </PlanButton>
            </div>
            <div className='my-3 flex flex-wrap items-center justify-between gap-2'>
              <h3
                className='m-0 font-st-serif text-[clamp(1.5rem,3vw,1.875rem)] leading-[1.2] font-normal text-balance'
                id='course-editor'
                ref={heading}
                tabIndex={-1}
              >
                {course
                  ? `Compare ${course.code} · ${course.title}`
                  : `My ${year} plan`}
              </h3>
              {course ? (
                <>
                  <p className='m-0'>
                    {course.credits} credits ·{' '}
                    {courseHours(workloads[courseId])}
                    {existing &&
                      ` · Currently in ${getTermLabel(existing.term)}`}
                  </p>
                  {!residency && (
                    <p className='m-0 text-sm/normal text-st-muted'>
                      {schedule?.terms.length
                        ? 'Choose residency in Current plan cost to compare prices.'
                        : 'Pricing unavailable.'}
                    </p>
                  )}
                  <div className={buttonRow}>
                    <PlanButton onClick={cancel}>Cancel comparison</PlanButton>
                    <PlanButton
                      aria-haspopup='dialog'
                      onClick={(event) =>
                        placement.setChoosing(event.currentTarget)
                      }
                    >
                      Choose exact position
                    </PlanButton>
                    {existing && (
                      <>
                        <PlanButton
                          disabled={position <= 0}
                          aria-label={`Move ${course.code} up in ${getTermLabel(existing.term)}`}
                          onClick={() => moveWithin(-1)}
                        >
                          Move up
                        </PlanButton>
                        <PlanButton
                          disabled={position >= siblings.length - 1}
                          aria-label={`Move ${course.code} down in ${getTermLabel(existing.term)}`}
                          onClick={() => moveWithin(1)}
                        >
                          Move down
                        </PlanButton>
                        <PlanButton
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
                        </PlanButton>
                      </>
                    )}
                  </div>
                </>
              ) : (
                <div className={buttonRow}>
                  <PlanButton
                    aria-pressed={!!placement.selection}
                    onClick={(event) => selectCourses(event.currentTarget)}
                  >
                    Select courses
                  </PlanButton>
                  <PlanButton onClick={() => browse()}>
                    Explore courses
                  </PlanButton>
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
          </ProgramMap>
        </div>
        <PrintablePlan
          study={browserPlan ? study : undefined}
          {...{ estimate, residency, workloads }}
        />
      </section>
      <div className='grid grid-cols-1 items-start gap-7 lg:grid-cols-[minmax(0,1.5fr)_minmax(22rem,1fr)] lg:gap-10 print:block'>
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
        <div className='grid min-w-0 gap-6'>
          <Requirements plan={plan} progress={progress} choose={choose} />
          <PlanCost
            estimate={estimate}
            available={!!schedule?.terms.length}
            residency={residency}
            setResidency={setResidency}
          />
        </div>
      </div>
      <footer className='mt-5 flex flex-wrap items-center justify-between gap-2 border-0 border-t border-solid border-st-line pt-3 print:hidden'>
        <p className='m-0 text-sm/normal text-st-muted'>
          Weekly hours are student averages. Check the{' '}
          <a href='/schedule'>schedule</a> for offerings and{' '}
          <a href='/costs'>costs</a> for published rates.
        </p>
        <div className={buttonRow}>
          <PlanButton onClick={() => window.print()}>Print plan</PlanButton>
          {plan.items.length > 0 && (
            <PlanButton
              onClick={() => {
                if (
                  window.confirm(
                    'Remove every scheduled course from this program? Your other programs and shortlist will not change.',
                  )
                ) {
                  showCalendar('compact');
                  change(
                    { ...plan, items: [] },
                    'Courses cleared for this program.',
                  );
                  focusAtTop(search.current);
                }
              }}
            >
              Clear plan
            </PlanButton>
          )}
        </div>
      </footer>
    </>
  );
}
