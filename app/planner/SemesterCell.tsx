import {
  IconArrowDownRight,
  IconCheck,
  IconLeaf,
  IconMoon,
  IconPlant2,
  IconPlus,
  IconSun,
} from '@tabler/icons-react';
import { getTermLabel } from '../schedule/_lib/semesters';
import { isOff, type Study } from './_lib/study';
import { studyLoad, type Workloads } from './_lib/workload';
import type { Semester } from './PlanCost';
import { catalog } from './storage';
import styles from './planner.module.css';

export const seasonHeaders = [
  { label: 'Spring', icon: IconPlant2, theme: styles.spring },
  { label: 'Summer', icon: IconSun, theme: styles.summer },
  { label: 'Fall', icon: IconLeaf, theme: styles.fall },
];

type CourseProps = {
  semester: Semester;
  workloads: Workloads;
  target: number;
  detailed: boolean;
};

function Courses({ semester, workloads, target, detailed }: CourseProps) {
  const { items } = semester;
  const { hours, known, missing, label } = studyLoad(items, workloads);
  const over = hours !== null && hours > target;
  return (
    <span className={styles.mapCourses} data-detailed={detailed}>
      <span className={styles.mapTitles}>
        {items.map(({ courseId, completed }) => {
          const course = catalog[courseId];
          const average = workloads[courseId];
          return (
            <span key={courseId}>
              <span className={styles.mapTitle}>
                <span>
                  {completed && <IconCheck size={15} aria-label='Completed' />}
                  <span className={styles.calendarTitle}>{course.title}</span>
                  {!detailed && (
                    <span className={styles.compactCode} title={course.title}>
                      {course.code}
                    </span>
                  )}
                </span>
                <span className={styles.hours}>
                  {average == null
                    ? 'Hours unknown'
                    : `${Math.round(average * 10) / 10}h`}
                </span>
              </span>
              {detailed && (
                <span className={styles.mapDetail}>
                  {course.code} · {course.credits} credits
                  {completed && ' · Completed'}
                </span>
              )}
            </span>
          );
        })}
      </span>
      {detailed ? (
        <span className={styles.mapDetail} data-over={over}>
          {known > 0 && hours !== null && (
            <span className={styles.meter} aria-hidden='true'>
              <span
                style={{ width: `${Math.min(100, (hours / target) * 100)}%` }}
              />
            </span>
          )}
          {label} · {target} h target
          {over && ` · ${Math.round((hours - target) * 10) / 10} h over target`}
        </span>
      ) : items.length > 1 ? (
        <span className={styles.hours}>
          {hours === null
            ? 'Overlap · no total'
            : missing
              ? label
              : `${hours}h total`}
        </span>
      ) : null}
    </span>
  );
}

export type CellAction =
  | { kind: 'view'; edit?: (term: string, button: HTMLButtonElement) => void }
  | { kind: 'loads'; setCount: (term: string, value: number) => void }
  | { kind: 'breaks'; toggle: (term: string) => void };

export default function SemesterCell({
  term,
  season,
  study,
  semester,
  workloads,
  target,
  detailed,
  forecast,
  excess,
  action,
  jump,
  drop,
}: Omit<CourseProps, 'semester'> & {
  term: string;
  season: (typeof seasonHeaders)[number];
  study: Study;
  semester?: Semester;
  forecast?: number;
  excess: number;
  action: CellAction;
  jump: (term: string) => void;
  drop?: string;
}) {
  const label = getTermLabel(term);
  const { start, targets, pace } = study;
  const items = semester?.items ?? [];
  const done = items.filter((item) => item.completed).length;
  const planned = items.length - done;
  const off = isOff(study, term);
  const placed = [done && `${done} done`, planned && `${planned} planned`]
    .filter(Boolean)
    .join(' · ');
  const unfilled = forecast ? `${forecast} to place` : '';
  const status =
    placed ||
    unfilled ||
    (off ? 'Off' : term < start ? 'Before start' : 'Open');
  const custom = targets?.[term];
  const load =
    custom || excess > 0
      ? `${custom && (off || done) ? 'Saved' : 'Goal'} ${custom ?? pace}`
      : '';
  const over = excess > 0 ? `Over by ${excess}` : '';
  const summary = [status, placed && unfilled, load, over]
    .filter(Boolean)
    .join(', ');
  const heading = (
    <span className={styles.mobileSeason}>
      <season.icon size={14} aria-hidden /> {season.label}
    </span>
  );
  if (action.kind === 'loads' && !off && !done) {
    return (
      <label className={`${styles.courseLoad} ${season.theme}`}>
        {heading}
        <select
          aria-label={`Course count for ${label}`}
          aria-describedby={`load-${term}`}
          value={custom ?? ''}
          onChange={(event) =>
            action.setCount(term, Number(event.currentTarget.value))
          }
        >
          <option value=''>Auto</option>
          <option value='1'>1</option>
          <option value='2'>2</option>
          <option value='3'>3</option>
        </select>
        <span id={`load-${term}`}>
          {status}
          {placed && unfilled && ` · ${unfilled}`}
          {over && ` · ${over}`}
        </span>
      </label>
    );
  }

  const edit = action.kind === 'view' && action.edit;
  const toggle = action.kind === 'breaks' && !semester && action.toggle;
  const intent = toggle
    ? off
      ? 'Reopen'
      : 'Take off'
    : action.kind === 'breaks'
      ? 'View courses to move in'
      : 'View';
  return (
    <div
      className={`${styles.mapCell} ${season.theme}`}
      data-state={off ? 'off' : semester ? 'occupied' : 'open'}
      data-open-term={!off && !semester ? term : undefined}
      data-drop-target={drop ? true : undefined}
    >
      <button
        type='button'
        aria-label={edit ? `Edit ${label}` : `${intent} ${label}: ${summary}`}
        aria-haspopup={edit ? 'dialog' : undefined}
        aria-describedby={edit ? `details-${term}` : undefined}
        onClick={(event) => {
          if (edit) edit(term, event.currentTarget);
          else if (toggle) toggle(term);
          else jump(term);
        }}
      >
        {heading}
        <span className={styles.mapContents} id={`details-${term}`}>
          {drop ? (
            `Drop · ${drop}`
          ) : semester ? (
            <Courses {...{ semester, workloads, target, detailed }} />
          ) : off ? (
            <span>
              <IconMoon size={16} aria-hidden /> Off
            </span>
          ) : term < start ? (
            'Before start'
          ) : (
            <span className={styles.mapOpen} data-forecast={forecast}>
              <IconPlus size={15} aria-hidden /> {unfilled || 'Open'}
            </span>
          )}
          {semester && unfilled && <span>{unfilled}</span>}
          {load && <strong className={styles.goal}>{load}</strong>}
          {over && <span>{over}</span>}
        </span>
      </button>
      {edit && (
        <button
          type='button'
          className={styles.mapJump}
          aria-label={`View ${label}: ${summary}`}
          title={`View ${label} in the course editor`}
          onClick={() => jump(term)}
        >
          <IconArrowDownRight size={16} aria-hidden />
          <span className={styles.srOnly}>{summary}</span>
        </button>
      )}
    </div>
  );
}
