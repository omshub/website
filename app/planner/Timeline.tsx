import { Button, NativeSelect, TextInput } from '@mantine/core';
import { useMemo, useRef, useState, type RefObject } from 'react';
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
import { courses, type Plan, type PlanItem, type Progress } from './_lib';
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

type Editor = {
  plan: Plan;
  progress: Progress;
  calendar: { initial: string; options: SemesterOption[] };
  change: (next: Plan, message: string) => void;
};

type Selection = { query: string; courseId: string };

function searchKey(text: string) {
  return text.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function CoursePicker({
  plan,
  progress,
  calendar,
  change,
  selection,
  select,
  semester,
  search,
}: Editor & {
  selection: Selection;
  select: (selection: Selection) => void;
  semester: RefObject<HTMLSelectElement | null>;
  search: RefObject<HTMLInputElement | null>;
}) {
  const [term, setTerm] = useState(calendar.initial);
  const picker = useRef<HTMLSelectElement>(null);
  const eligibleCourses = useMemo(() => {
    const eligible = new Set(
      progress.decisions.flatMap(({ options }) => options),
    );
    return courses.filter(({ id }) => eligible.has(id));
  }, [progress]);
  const query = searchKey(selection.query);
  const matches = query
    ? eligibleCourses.filter(
        ({ code, title, id }) =>
          searchKey(`${code} ${title}`).includes(query) ||
          searchKey(id).includes(query),
      )
    : eligibleCourses;
  const selected =
    matches.length === 1
      ? matches[0]
      : matches.find(({ id }) => id === selection.courseId);
  const duplicate = plan.items.find(
    ({ courseId }) => courseId === selected?.id,
  );

  function reset() {
    select({ query: '', courseId: '' });
    search.current?.focus();
  }

  function add() {
    if (!selected || duplicate) return;
    const item = { courseId: selected.id, term, completed: false };
    change(
      { ...plan, items: [...plan.items, item] },
      `Added ${selected.code} to ${getTermLabel(term)}.`,
    );
    reset();
  }

  return (
    <section aria-label='Add a course' className={styles.picker}>
      <TextInput
        label='Search courses'
        ref={search}
        size='md'
        type='search'
        autoComplete='off'
        spellCheck={false}
        placeholder='Course code or title'
        value={selection.query}
        onChange={(event) =>
          select({ courseId: '', query: event.currentTarget.value })
        }
        onKeyDown={(event) => {
          if (event.key === 'Escape') reset();
          if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
            if (selected) semester.current?.focus();
            else picker.current?.focus();
          }
        }}
      />
      <NativeSelect
        label='Course'
        size='md'
        ref={picker}
        disabled={!matches.length}
        value={selected?.id ?? ''}
        onChange={(event) =>
          select({ ...selection, courseId: event.currentTarget.value })
        }
      >
        <option value='' disabled>
          {matches.length
            ? `Choose from ${matches.length} courses`
            : 'No courses found'}
        </option>
        {matches.map(({ id, code, title }) => (
          <option key={id} value={id}>
            {code} {title}
          </option>
        ))}
      </NativeSelect>
      <div aria-live='polite' className={styles.result}>
        {!matches.length &&
          'No match in this track. Try another code or title.'}
        {selected &&
          `${selected.code} ${selected.title}, ${selected.credits} credits.`}
        {duplicate &&
          ` Already in ${getTermLabel(duplicate.term)}. Edit the course below to move it.`}
      </div>
      <div className={styles.add}>
        <NativeSelect
          label='Semester'
          size='md'
          data={calendar.options}
          ref={semester}
          value={term}
          onChange={(event) => setTerm(event.currentTarget.value)}
        />
        <Button
          variant='filled'
          size='md'
          color='#006DAA'
          disabled={!selected || !!duplicate}
          onClick={add}
        >
          Add course
        </Button>
      </div>
    </section>
  );
}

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
  const { code, title, credits } = catalog[item.courseId];
  const action = item.completed ? 'Undo completion' : 'Mark complete';
  return (
    <li className={styles.row}>
      <div>
        <strong>{code}</strong> {title}
        <p className={styles.caption}>
          {credits} credits. {item.completed ? 'Completed' : 'Planned'}.{' '}
          {group ?? 'Not counted toward this track.'}
        </p>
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
          <NativeSelect
            size='md'
            label={`Move ${code} to`}
            data={options}
            value={term}
            onChange={(event) => setTerm(event.currentTarget.value)}
          />
          <Button
            variant='filled'
            size='md'
            color='#006DAA'
            disabled={term === item.term}
            onClick={() =>
              update(
                { ...item, term },
                `Moved ${code} to ${getTermLabel(term)}.`,
              )
            }
          >
            Move
          </Button>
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
}: Editor & {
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
      {!plan.items.length && (
        <p>
          No courses yet. Choose a course above or open a requirement to find
          options.
        </p>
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
