import { IconCalendar, IconCheck } from '@tabler/icons-react';
import type { TuitionSchedule } from '@/lib/studentResources';
import { money } from '../costs/format';
import type { Residency } from '../costs/pricing';
import { defaultTerm } from '../costs/term';
import {
  getFutureCandidates,
  getPastSemesters,
  getTermLabel,
} from '../schedule/_lib/semesters';
import { type Plan, type Progress } from './_lib';
import { courseHours, studyLoad, type Workloads } from './_lib/workload';
import { pricePlan, type Estimate, type Semester } from './PlanCost';
import { catalog } from './storage';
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

function place(plan: Plan, courseId: string, term: string): Plan {
  const current = plan.items.find((item) => item.courseId === courseId);
  if (current?.term === term) return plan;
  if (current)
    return {
      ...plan,
      items: plan.items.map((item) =>
        item === current ? { ...item, term } : item,
      ),
    };
  return {
    ...plan,
    items: [...plan.items, { courseId, term, completed: false }],
    shortlist: (plan.shortlist ?? []).filter((id) => id !== courseId),
  };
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

function CourseRows({
  semester,
  plan,
  progress,
  change,
  select,
  workloads,
}: Pick<Editor, 'plan' | 'progress' | 'change' | 'select' | 'workloads'> & {
  semester: Semester;
}) {
  return (
    <ul>
      {semester.items.map((item) => {
        const { code, title, credits } = catalog[item.courseId];
        const group = progress.decisions.find(({ matched }) =>
          matched.includes(item.courseId),
        );
        const action = item.completed ? 'Undo completion' : 'Mark complete';
        return (
          <li key={item.courseId} className={styles.row}>
            <div className={styles.course}>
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
            </div>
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
  const { courseId, preferred, plan, workloads } = editor;
  const moving = plan.items.some((item) => item.courseId === courseId);
  const summaries = seasons.map(({ code, starts, theme }) => {
    const term = year + code;
    const proposed = courseId ? place(plan, courseId, term) : plan;
    const projection =
      proposed === plan ? estimate : pricePlan(proposed, schedule, residency);
    const semester = projection.semesters.find((entry) => entry.term === term);
    const items = semester?.items ?? [];
    return {
      term,
      code,
      starts,
      theme,
      proposed,
      projection,
      semester,
      items,
      ...studyLoad(items, workloads),
    };
  });
  const scale = Math.max(
    target * 1.2,
    ...summaries.map(({ hours }) => hours ?? 0),
  );
  const costScale = Math.max(
    ...summaries.map(({ semester }) => semester?.total ?? 0),
  );
  const other = estimate.semesters.filter(({ term }) => !term.startsWith(year));
  return (
    <>
      <div className={styles.seasons}>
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
            const chosen = preferred === term;
            return (
              <section
                key={term}
                aria-labelledby={`term-${term}`}
                className={`${styles.term} ${theme}`}
                data-selected={chosen}
              >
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
                <div className={styles.summary}>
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
                    <div className={styles.meter} aria-hidden='true'>
                      <span style={{ width: `${(100 * hours) / scale}%` }} />
                      <i style={{ left: `${(100 * target) / scale}%` }} />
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
                      <div className={styles.meter} aria-hidden='true'>
                        {price != null && costScale > 0 && (
                          <span
                            style={{ width: `${(100 * price) / costScale}%` }}
                          />
                        )}
                      </div>
                      {courseId && (
                        <PlanImpact estimate={projection} current={estimate} />
                      )}
                    </>
                  )}
                  {courseId ? (
                    <p className={styles.caption}>
                      {others.length
                        ? `With ${others.map(({ courseId }) => catalog[courseId].code).join(', ')}`
                        : 'No other courses'}
                    </p>
                  ) : semester ? (
                    <CourseRows semester={semester} {...editor} />
                  ) : (
                    <p className={styles.caption}>No courses yet</p>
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
              <CourseRows semester={semester} {...editor} />
            </div>
          ))}
        </section>
      )}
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
