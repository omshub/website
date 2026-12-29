import { IconCheck, IconChevronDown } from '@tabler/icons-react';
import tools from '@/components/StudentTools.module.css';
import { programs, type Plan, type Progress } from './_lib';
import { catalog } from './storage';
import styles from './planner.module.css';

export function CreditKey({
  progress,
  credits,
}: {
  progress: Progress;
  credits: number;
}) {
  const parts = [
    {
      label: 'Completed',
      count: progress.completedCredits,
      color: styles.completed,
    },
    { label: 'Planned', count: progress.plannedCredits, color: styles.planned },
    {
      label: 'Remaining',
      count: progress.remainingCredits,
      color: styles.remaining,
    },
  ];
  return (
    <section aria-label='Degree progress' className={styles.creditKey}>
      <div className={styles.balance}>
        <h2 className={tools.kicker}>Degree progress</h2>
        <span>
          <strong>{credits}</strong> credits required
        </span>
      </div>
      <div className={styles.rail} aria-hidden='true'>
        {parts.map(({ label, count, color }) => (
          <span
            key={label}
            className={color}
            style={{ width: `${(100 * count) / credits}%` }}
          />
        ))}
      </div>
      <ul>
        {parts.map(({ label, count, color }) => (
          <li key={label}>
            <span aria-hidden='true' className={color} />
            {label} <strong>{count}</strong>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Requirements({
  plan,
  progress,
  choose,
}: {
  plan: Plan;
  progress: Progress;
  choose: (courseId: string) => void;
}) {
  const program = programs[plan.program];
  const track = program.tracks.find(({ id }) => id === plan.track);
  const included = new Set(plan.items.map(({ courseId }) => courseId));
  const missing = progress.decisions.filter(
    ({ required, matched }) => matched.length < required,
  );
  return (
    <section aria-labelledby='requirements' className={styles.requirements}>
      <h2 id='requirements' className={tools.sectionTitle} tabIndex={-1}>
        {plan.program === 'cs'
          ? 'Specialization requirements'
          : 'Track requirements'}
      </h2>
      <strong className={styles.trackName}>{track?.name}</strong>
      <p>
        {missing.length
          ? `${missing.length} ${missing.length === 1 ? 'group needs' : 'groups need'} courses. Each course counts once.`
          : 'Credit totals alone do not confirm degree eligibility.'}
      </p>
      {progress.warnings.map((text) => (
        <p key={text} className={styles.notice}>
          {text}
        </p>
      ))}
      {progress.decisions.map(
        ({ id, label, required, options, matched, completed, note }) => (
          <details key={`${plan.track}-${id}`}>
            <summary>
              <span>{label}</span>
              <span className={styles.slots} aria-hidden='true'>
                {Array.from({ length: required }, (_, index) => (
                  <span
                    key={index}
                    className={
                      index < completed.length
                        ? styles.completed
                        : index < matched.length
                          ? styles.planned
                          : styles.remaining
                    }
                  >
                    {index < completed.length && (
                      <IconCheck size={12} aria-hidden />
                    )}
                  </span>
                ))}
              </span>
              <strong>
                {matched.length} of {required}
              </strong>
              <IconChevronDown size={18} aria-hidden />
            </summary>
            <div>
              <p>
                {completed.length} completed,{' '}
                {matched.length - completed.length} planned,{' '}
                {required - matched.length} remaining.
              </p>
              {note && <p>{note}</p>}
              <ul className={styles.choices}>
                {options.map((option) => {
                  const course = catalog[option];
                  const name = (
                    <>
                      <strong>{course.code}</strong> {course.title}
                    </>
                  );
                  return (
                    <li key={option}>
                      {included.has(option) ? (
                        <>
                          {name}{' '}
                          <strong>
                            {completed.includes(option)
                              ? 'Completed'
                              : matched.includes(option)
                                ? 'Planned'
                                : 'Already in plan'}
                          </strong>
                        </>
                      ) : (
                        <button type='button' onClick={() => choose(option)}>
                          {name}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          </details>
        ),
      )}
      <details className={styles.notes}>
        <summary>
          Program rules and sources <IconChevronDown size={18} aria-hidden />
        </summary>
        {track?.notes.map((note) => (
          <p key={note}>{note}</p>
        ))}
        {program.notes.map((note) => (
          <p key={note}>{note}</p>
        ))}
        <p className={styles.caption}>Source: {program.source}</p>
      </details>
    </section>
  );
}
