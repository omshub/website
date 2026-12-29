import { useMemo, useState } from 'react';
import { getTermLabel } from '../schedule/_lib/semesters';
import type { Plan, Progress } from './_lib';
import { project, seasons, terms, toggleBreak, type Study } from './_lib/study';
import CoursePattern from './CoursePattern';
import { studyLoad, type Workloads } from './_lib/workload';
import type { Estimate } from './PlanCost';
import type { Placement } from './usePlacement';
import styles from './planner.module.css';

const startOptions = terms.map((term) => (
  <option key={term} value={term}>
    {getTermLabel(term)}
  </option>
));

export default function ProgramMap({
  plan,
  progress,
  study,
  year,
  current,
  estimate,
  workloads,
  placement,
  jump,
  edit,
}: {
  plan: Plan;
  progress: Progress;
  study: Study;
  year: string;
  current: string;
  estimate: Estimate;
  workloads: Workloads;
  placement: Placement;
  jump: (term: string) => void;
  edit?: (study: Study, message: string) => void;
}) {
  const [mode, setMode] = useState<'view' | 'breaks' | 'loads'>('view');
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
  const shown = new Set([year, start.slice(0, 4)]);
  for (const term of [
    ...semesters.keys(),
    ...projected.keys(),
    ...breaks,
    ...targetTerms,
  ])
    shown.add(term.slice(0, 4));
  const rows = [...shown].sort();

  function setCount(term: string, value: number) {
    if (!edit) return;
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
  const { dragging } = placement;
  const additions =
    dragging && Array.from(dragging.ids, (courseId) => ({ courseId }));
  const summers = terms
    .filter((term) => term >= start && term.endsWith('05'))
    .slice(0, 6);
  const available = summers.filter(
    (term) => !semesters.has(term) && !breaks.includes(term),
  );

  return (
    <section className={styles.map} aria-label='Program timeline'>
      <div className={styles.mapHeader}>
        <div aria-live='polite' aria-atomic='true'>
          <h3>
            {remaining ? 'Estimated finish' : 'Requirements covered'}:{' '}
            <span>{finish ? getTermLabel(finish) : 'Beyond Fall 2099'}</span>
          </h3>
          <p>
            {completed} of {total} courses complete · {matched - completed}{' '}
            planned · {remaining} to place
            {finish &&
              ` · ${active} study ${active === 1 ? 'term' : 'terms'} left`}
          </p>
        </div>
        {edit && (
          <div className={styles.mapControls}>
            <label>
              Starting semester
              <select
                value={start}
                onChange={(event) => {
                  const next = event.currentTarget.value;
                  edit(
                    { ...study, start: next },
                    `Start set to ${getTermLabel(next)}. Existing courses and breaks kept.`,
                  );
                }}
              >
                {startOptions}
              </select>
            </label>
            <label>
              Study pace
              <select
                value={pace}
                onChange={(event) => {
                  const next = Number(event.currentTarget.value);
                  if (next === 1 || next === 2 || next === 3)
                    edit(
                      { ...study, pace: next },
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
      </div>
      <p className={edit ? styles.printOnly : styles.caption}>
        Start: {getTermLabel(start)} · Pace: {pace}{' '}
        {pace === 1 ? 'course' : 'courses'} per term
        {targets && (
          <>
            <br />
            Course goals:{' '}
            {targetTerms
              .map(
                (term) =>
                  `${getTermLabel(term)}: ${targets[term]}${breaks.includes(term) ? ' (off)' : ''}`,
              )
              .join(' · ')}
          </>
        )}
      </p>
      {!edit && (
        <p className={styles.caption}>
          Use a browser plan to set your start, pace and semesters off.
        </p>
      )}
      <div className={styles.mapBar}>
        <p className={styles.caption}>
          {mode === 'breaks' &&
            'Select an open term to take it off, or an off term to reopen it. Move courses first.'}
          {mode === 'view' &&
            'Choose a semester to view it. Open terms are available, not breaks.'}
          {mode === 'loads' &&
            `Choose counts in the grid or apply a pattern. Auto follows your study pace (${pace}). Other counts stay fixed.`}
        </p>
        {edit && (
          <button
            type='button'
            aria-pressed={mode === 'loads'}
            onClick={() => setMode(mode === 'loads' ? 'view' : 'loads')}
          >
            {mode === 'loads' ? 'Done editing loads' : 'Edit course loads'}
          </button>
        )}
        {edit && (
          <button
            type='button'
            aria-pressed={mode === 'breaks'}
            onClick={() => setMode(mode === 'breaks' ? 'view' : 'breaks')}
          >
            {mode === 'breaks' ? 'Done editing breaks' : 'Edit breaks'}
          </button>
        )}
        {edit && mode === 'breaks' && available.length > 0 && (
          <button
            type='button'
            onClick={() =>
              edit(
                { ...study, breaks: [...breaks, ...available].sort() },
                `${available.length} open summers marked off. Courses kept.`,
              )
            }
          >
            Take open summers off through {summers.at(-1)?.slice(0, 4)}
          </button>
        )}
      </div>
      {edit && mode === 'loads' && (
        <CoursePattern
          key={start}
          study={study}
          calendar={result}
          forecast={(candidate) => project(plan, progress, candidate, current)}
          edit={edit}
        />
      )}
      <div className={styles.grid}>
        <div className={styles.mapRow}>
          <span />
          <strong className={styles.spring}>Spring</strong>
          <strong className={styles.summer}>Summer</strong>
          <strong className={styles.fall}>Fall</strong>
        </div>
        {rows.map((value, index) => (
          <div
            className={styles.mapRow}
            key={value}
            data-current={year === value}
          >
            <strong>
              {index > 0 && Number(value) > Number(rows[index - 1]) + 1 && (
                <small>…</small>
              )}
              {value}
            </strong>
            {seasons.map((code) => {
              const term = value + code;
              const label = getTermLabel(term);
              const items = semesters.get(term)?.items ?? [];
              const done = items.filter((item) => item.completed).length;
              const planned = items.length - done;
              const off = breaks.includes(term);
              const forecast = projected.get(term);
              const placed = [
                done && `${done} done`,
                planned && `${planned} planned`,
              ]
                .filter(Boolean)
                .join(' · ');
              const unfilled = forecast ? `${forecast} to place` : '';
              const status =
                placed ||
                unfilled ||
                (off ? 'Off' : term < start ? 'Before start' : 'Open');
              const mixed = placed && unfilled;
              const custom = targets?.[term];
              const excess = -result.capacity(term);
              const load =
                custom || excess > 0
                  ? `${custom && (off || done) ? 'Saved' : 'Goal'} ${custom ?? pace}`
                  : '';
              const over = excess > 0 ? `Over by ${excess}` : '';
              const summary = [status, mixed && unfilled, load, over]
                .filter(Boolean)
                .join(', ');
              if (edit && mode === 'loads' && !off && !done && !dragging) {
                return (
                  <label key={term} className={styles.courseLoad}>
                    <select
                      aria-label={`Course count for ${label}`}
                      aria-describedby={`load-${term}`}
                      value={custom ?? ''}
                      onChange={(event) =>
                        setCount(term, Number(event.currentTarget.value))
                      }
                    >
                      <option value=''>Auto</option>
                      <option value='1'>1</option>
                      <option value='2'>2</option>
                      <option value='3'>3</option>
                    </select>
                    <span id={`load-${term}`}>
                      {status}
                      {mixed && ` · ${unfilled}`}
                      {over && ` · ${over}`}
                    </span>
                  </label>
                );
              }
              const action =
                mode === 'breaks' && edit
                  ? off
                    ? 'Reopen'
                    : items.length
                      ? 'View courses to move in'
                      : 'Take off'
                  : 'View';
              const drop = dragging?.target?.term === term && !items.length;
              return (
                <button
                  key={term}
                  type='button'
                  data-open-term={!off && !items.length ? term : undefined}
                  data-drop-target={drop || undefined}
                  data-state={off ? 'off' : items.length ? 'occupied' : 'open'}
                  data-forecast={forecast}
                  aria-label={`${action} ${label}: ${summary}`}
                  onClick={() => {
                    if (!edit || mode !== 'breaks' || items.length)
                      return jump(term);
                    const next = toggleBreak(plan, study, term);
                    if (next.study)
                      edit(
                        next.study,
                        `${label} ${off ? 'reopened' : 'marked off'}.`,
                      );
                  }}
                >
                  {drop && additions
                    ? `Drop · ${studyLoad(additions, workloads).label}`
                    : status}
                  {mixed && <span>{unfilled}</span>}
                  {load && <strong className={styles.goal}>{load}</strong>}
                  {over && <span>{over}</span>}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <p className={styles.caption}>
        “To place” shows projected spots, not scheduled courses. Estimates cover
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
