import { IconCheck, IconCalendar } from '@tabler/icons-react';
import { useRef, useState } from 'react';
import type { TuitionSchedule } from '@/lib/studentResources';
import { money } from '../costs/format';
import { estimateCost, type Residency } from '../costs/pricing';
import { defaultTerm } from '../costs/term';
import {
  getFutureCandidates,
  getPastSemesters,
  getTermLabel,
  type SemesterOption,
} from '../schedule/_lib/semesters';
import { type Plan, type PlanItem, type Progress } from './_lib';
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
    options: past
      .reverse()
      .concat(future.map((value) => ({ value, label: getTermLabel(value) }))),
  };
}

export type Editor = {
  plan: Plan;
  progress: Progress;
  calendar: { initial: string; options: SemesterOption[] };
  change: (next: Plan, message: string) => void;
};

function CourseRow({
  item,
  group,
  options,
  update,
}: {
  item: PlanItem;
  group?: string;
  options: Editor['calendar']['options'];
  update: (next: PlanItem | null, message: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [term, setTerm] = useState(item.term);
  const edit = useRef<HTMLButtonElement>(null);
  const { code, title, credits } = catalog[item.courseId];
  const action = item.completed ? 'Undo completion' : 'Mark complete';
  return (
    <li
      className={styles.row}
      onKeyDown={(event) => {
        if (editing && event.key === 'Escape') {
          setEditing(false);
          edit.current?.focus();
        }
      }}
    >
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
          {credits} credits · {group ?? 'Not counted toward this track'}
        </span>
      </div>
      <div className={styles.actions}>
        <button
          type='button'
          aria-label={`${action}: ${code}`}
          onClick={() =>
            update(
              { ...item, completed: !item.completed },
              `${code} marked ${item.completed ? 'planned' : 'complete'}.`,
            )
          }
        >
          {action}
        </button>
        <button
          type='button'
          ref={edit}
          aria-expanded={editing}
          aria-label={`${editing ? 'Cancel edit' : 'Edit'}: ${code}`}
          onClick={() => {
            setTerm(item.term);
            setEditing(!editing);
          }}
        >
          {editing ? 'Cancel edit' : 'Edit'}
        </button>
      </div>
      {editing && (
        <div className={styles.edit}>
          <label>
            Move {code} to
            <select
              value={term}
              onChange={(event) => setTerm(event.currentTarget.value)}
            >
              {!options.some(({ value }) => value === item.term) && (
                <option value={item.term}>{getTermLabel(item.term)}</option>
              )}
              {options.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <button
            type='button'
            className={styles.primary}
            disabled={term === item.term}
            onClick={() =>
              update(
                { ...item, term },
                `Moved ${code} to ${getTermLabel(term)}.`,
              )
            }
          >
            Move
          </button>
          <button
            type='button'
            onClick={() => update(null, `Removed ${code}.`)}
          >
            Remove course
          </button>
        </div>
      )}
    </li>
  );
}

export function Timeline({
  plan,
  progress,
  calendar,
  change,
  schedule,
  residency,
  select,
}: Editor & {
  select: (id: string) => void;
  schedule: TuitionSchedule | null;
  residency?: Residency;
}) {
  const timeline = useRef<HTMLDivElement>(null);
  const terms = new Map<string, PlanItem[]>();
  for (const item of plan.items) {
    const group = terms.get(item.term);
    if (group) group.push(item);
    else terms.set(item.term, [item]);
  }
  return (
    <div ref={timeline} tabIndex={-1} className={styles.timeline}>
      {!plan.items.length && progress.decisions[0] && (
        <div className={styles.empty}>
          <p>No courses yet. Start with a requirement:</p>
          <strong>{progress.decisions[0].label}</strong>
          <ul className={styles.choices}>
            {progress.decisions[0].options.map((id) => (
              <li key={id}>
                <button type='button' onClick={() => select(id)}>
                  <strong>{catalog[id].code}</strong> {catalog[id].title}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {Array.from(terms)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([term, items]) => {
          const credits = items.reduce(
            (sum, { courseId }) => sum + catalog[courseId].credits,
            0,
          );
          const pricing = schedule?.terms.find((entry) => entry.term === term);
          const total =
            pricing &&
            residency &&
            estimateCost(
              pricing.rates[plan.program][residency],
              pricing.fee,
              credits,
            )?.total;
          return (
            <section key={term} className={styles.term}>
              <div className={styles.termTitle}>
                <h3>{getTermLabel(term)}</h3>
                <span>{credits} credits</span>
                {residency && (
                  <strong>
                    {total == null
                      ? 'Estimate unavailable'
                      : `Estimated ${money(total)}`}
                  </strong>
                )}
              </div>
              <ul>
                {items.map((item) => (
                  <CourseRow
                    key={item.courseId}
                    item={item}
                    options={calendar.options}
                    group={
                      progress.decisions.find(({ matched }) =>
                        matched.includes(item.courseId),
                      )?.label
                    }
                    update={(next, message) => {
                      const items = next
                        ? plan.items.map((entry) =>
                            entry === item ? next : entry,
                          )
                        : plan.items.filter((entry) => entry !== item);
                      change({ ...plan, items }, message);
                      if (next?.term !== item.term) timeline.current?.focus();
                    }}
                  />
                ))}
              </ul>
            </section>
          );
        })}
    </div>
  );
}
