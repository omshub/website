import { useRef, useState } from 'react';
import { getTermLabel } from '../schedule/_lib/semesters';
import {
  patternLimit,
  previewPattern,
  type Study,
  type StudyWindow,
} from './_lib/study';
import styles from './planner.module.css';

type Forecast = StudyWindow & {
  finish: string | null;
  capacity: (term: string) => number;
};

export default function CoursePattern({
  study,
  calendar,
  forecast,
  edit,
}: {
  study: Study;
  calendar: Forecast;
  forecast: (candidate: Study) => Forecast;
  edit: (study: Study, message: string) => void;
}) {
  const field = useRef<HTMLInputElement>(null);
  const [input, setInput] = useState('');
  const pattern = input ? previewPattern(input, calendar) : null;
  const candidate =
    pattern?.targets &&
    Object.entries(pattern.targets).some(
      ([term, load]) => study.targets?.[term] !== load,
    )
      ? { ...study, targets: { ...study.targets, ...pattern.targets } }
      : null;
  const trial = candidate ? forecast(candidate) : calendar;
  return (
    <form
      className={styles.pattern}
      onSubmit={(event) => {
        event.preventDefault();
        if (!candidate) return;
        edit(
          candidate,
          'Course loads set for the previewed semesters. Courses kept.',
        );
        setInput('');
      }}
    >
      <div className={styles.patternEntry}>
        <label>
          Course pattern
          <input
            ref={field}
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
        <button type='submit' className={styles.primary} disabled={!candidate}>
          Apply once
        </button>
        {input && (
          <button
            type='button'
            aria-label='Clear pattern'
            onClick={() => {
              setInput('');
              field.current?.focus();
            }}
          >
            Clear
          </button>
        )}
      </div>
      <p id='pattern-help' className={styles.caption}>
        Try any combination of 1, 2 or 3 courses per semester for up to{' '}
        {patternLimit} terms. Start in {getTermLabel(calendar.from)}, skipping
        breaks and completed terms. Clear to discard or apply once to save.
      </p>
      <div id='pattern-preview' aria-live='polite' aria-atomic='true'>
        {pattern?.error && <strong>{pattern.error}</strong>}
        {pattern?.preview && (
          <>
            <p className={styles.finishTrial}>
              <span>
                Current finish:{' '}
                {calendar.finish
                  ? getTermLabel(calendar.finish)
                  : 'Beyond Fall 2099'}
              </span>
              <b>
                With this pattern:{' '}
                {trial.finish ? getTermLabel(trial.finish) : 'Beyond Fall 2099'}
                {trial.finish &&
                  trial.finish === calendar.finish &&
                  ' (unchanged)'}
              </b>
            </p>
            <ul>
              {pattern.preview.map((entry) => {
                const excess = -trial.capacity(entry.term);
                return (
                  <li key={entry.term}>
                    {getTermLabel(entry.term)}:{' '}
                    {'reason' in entry ? (
                      `skipped (${entry.reason})`
                    ) : (
                      <>
                        <b>
                          {entry.load} {entry.load === 1 ? 'course' : 'courses'}
                        </b>
                        {excess > 0 &&
                          ` (${entry.load + excess} already scheduled)`}
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
            {!candidate && <p>These course loads are already set.</p>}
          </>
        )}
      </div>
    </form>
  );
}
