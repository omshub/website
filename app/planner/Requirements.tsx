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
      <h2>{credits} credits required</h2>
      <div className={styles.rail} aria-hidden='true'>
        {parts.map(({ label, count, color }) => (
          <span key={label} className={color} style={{ flexGrow: count }} />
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
      <h2 id='requirements' tabIndex={-1}>
        Track requirements
      </h2>
      <p>
        {missing.length
          ? `Each course counts once. Choose courses for ${missing.length} open ${missing.length === 1 ? 'group' : 'groups'}.`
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
              <strong>
                {matched.length} of {required}
              </strong>
            </summary>
            <div>
              <p>
                {completed.length} completed,{' '}
                {matched.length - completed.length} planned,{' '}
                {required - matched.length} remaining.
              </p>
              {note && <p>{note}</p>}
              <ul>
                {options.map((option) => {
                  const course = catalog[option];
                  const name = `${course.code} ${course.title}`;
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
      <div className={styles.notes}>
        {track?.notes.map((note) => (
          <p key={note}>{note}</p>
        ))}
        {program.notes.map((note) => (
          <p key={note}>{note}</p>
        ))}
        <p className={styles.caption}>Source: {program.source}</p>
      </div>
    </section>
  );
}
