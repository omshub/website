import { useState } from 'react';
import { getTermLabel } from '../schedule/_lib/semesters';
import {
  patternLimit,
  previewPattern,
  type Study,
  type StudyWindow,
} from './_lib/study';
import styles from './planner.module.css';

export default function CoursePattern({
  study,
  calendar,
  edit,
}: {
  study: Study;
  calendar: StudyWindow;
  edit: (study: Study, message: string) => void;
}) {
  const [input, setInput] = useState('');
  const pattern = input ? previewPattern(input, calendar) : null;
  const changes =
    pattern?.targets &&
    Object.entries(pattern.targets).some(
      ([term, load]) => study.targets?.[term] !== load,
    );
  return (
    <form
      className={styles.pattern}
      onSubmit={(event) => {
        event.preventDefault();
        if (!changes || !pattern?.targets) return;
        edit(
          { ...study, targets: { ...study.targets, ...pattern.targets } },
          'Course loads set for the previewed semesters. Courses kept.',
        );
        setInput('');
      }}
    >
      <div className={styles.patternEntry}>
        <label>
          Course pattern
          <input
            type='text'
            inputMode='numeric'
            autoComplete='off'
            placeholder='e.g. 2112'
            value={input}
            onChange={(event) => setInput(event.currentTarget.value)}
            aria-invalid={!!pattern?.error}
            aria-describedby='pattern-help pattern-preview'
          />
        </label>
        <button type='submit' className={styles.primary} disabled={!changes}>
          Apply once
        </button>
      </div>
      <p id='pattern-help' className={styles.caption}>
        Enter 1, 2 or 3 courses per semester, up to {patternLimit} terms. The
        pattern starts in {getTermLabel(calendar.from)} and skips breaks and
        completed terms.
      </p>
      <div id='pattern-preview' aria-live='polite' aria-atomic='true'>
        {pattern?.error && <strong>{pattern.error}</strong>}
        {pattern?.preview && (
          <>
            <ul>
              {pattern.preview.map((entry) => (
                <li key={entry.term}>
                  {getTermLabel(entry.term)}:{' '}
                  {'reason' in entry ? (
                    `skipped (${entry.reason})`
                  ) : (
                    <b>
                      {entry.load} {entry.load === 1 ? 'course' : 'courses'}
                    </b>
                  )}
                </li>
              ))}
            </ul>
            {!changes && <p>These course loads are already set.</p>}
          </>
        )}
      </div>
    </form>
  );
}
