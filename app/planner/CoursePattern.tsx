import { TextInput } from '@mantine/core';
import { useRef, useState } from 'react';
import { getTermLabel } from '../schedule/_lib/semesters';
import {
  patternLimit,
  previewPattern,
  type Study,
  type StudyWindow,
} from './_lib/study';
import { PlanButton } from './PlannerControls';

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
      className='grid grid-cols-[minmax(0,20rem)_minmax(0,1fr)] items-end gap-x-4 gap-y-2 border-0 border-y border-solid border-st-line py-3 [@media(max-width:48em)]:grid-cols-1 print:hidden'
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
      <div className='flex items-end gap-2'>
        <TextInput
          label='Course pattern'
          size='md'
          radius='md'
          flex={1}
          miw={0}
          classNames={{
            input: 'min-h-12 tracking-[0.1em] placeholder:tracking-normal',
          }}
          ref={field}
          inputMode='numeric'
          autoComplete='off'
          placeholder='e.g. 2112'
          value={input}
          onChange={(event) => setInput(event.currentTarget.value)}
          error={!!pattern?.error}
          attributes={{
            input: { 'aria-describedby': 'pattern-help pattern-preview' },
          }}
        />
        <PlanButton
          className='flex-none px-3!'
          type='submit'
          primary
          disabled={!candidate}
        >
          Apply once
        </PlanButton>
        {input && (
          <PlanButton
            className='flex-none px-1!'
            aria-label='Clear pattern'
            onClick={() => {
              setInput('');
              field.current?.focus();
            }}
          >
            Clear
          </PlanButton>
        )}
      </div>
      <p id='pattern-help' className='m-0 text-sm/normal text-st-muted'>
        Try any combination of 1, 2 or 3 courses per semester for up to{' '}
        {patternLimit} terms. Start in {getTermLabel(calendar.from)}, skipping
        breaks and completed terms. Clear to discard or apply once to save.
      </p>
      <div
        className='col-span-full empty:hidden [&_b]:text-st-brand'
        id='pattern-preview'
        aria-live='polite'
        aria-atomic='true'
      >
        {pattern?.error && <strong>{pattern.error}</strong>}
        {pattern?.preview && (
          <>
            <p className='m-0 flex flex-wrap gap-x-5 gap-y-0.5 py-1 text-base'>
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
            <ul className='m-0 flex max-h-40 list-none flex-wrap gap-x-5 gap-y-1 overflow-auto p-0'>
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
            {!candidate && (
              <p className='m-0'>These course loads are already set.</p>
            )}
          </>
        )}
      </div>
    </form>
  );
}
