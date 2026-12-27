'use client';

import { IconListCheck } from '@tabler/icons-react';
import tools from '@/components/StudentTools.module.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { TuitionSchedule } from '@/lib/studentResources';
import { programs as programLabels, residencies } from '../costs/format';
import type { Residency } from '../costs/pricing';
import { getProgress, programs, type Plan } from './_lib';
import { openSession, save, type Session } from './storage';
import { CreditKey, Requirements } from './Requirements';
import { Timeline, semesterChoices } from './Timeline';
import CoursePicker from './CoursePicker';
import styles from './planner.module.css';

type Props = { schedule: TuitionSchedule | null };

export default function Planner({ schedule }: Props) {
  const [session, setSession] = useState<Session | null>(null);
  useEffect(() => setSession(openSession()), []);
  if (!session) {
    return <p>Enable JavaScript to build and save a plan in this browser.</p>;
  }
  const { book, status } = session;
  const plan = book.plans[book.active];

  const update = (next: Plan) => {
    setSession(
      save(session, {
        active: next.program,
        plans: { ...book.plans, [next.program]: next },
      }),
    );
  };

  return (
    <div data-clarity-mask='true' data-nosnippet=''>
      {status !== 'ready' && (
        <div className={styles.notice} role='alert'>
          {status === 'damaged' && (
            <>
              Some saved data couldn’t be read. Review the recovered courses in
              each program. The original data has not been overwritten.{' '}
              <button
                type='button'
                onClick={() => {
                  if (
                    window.confirm(
                      'Replace the damaged copy for all three programs with the plans shown here?',
                    )
                  ) {
                    setSession(save({ ...session, status: 'ready' }, book));
                  }
                }}
              >
                Save recovered plans
              </button>
            </>
          )}
          {status === 'changed' &&
            'Plans changed in another tab. The other copy has not been overwritten.'}
          {status === 'unavailable' && (
            <>
              Browser storage is unavailable.{' '}
              <button
                type='button'
                onClick={() => setSession(save(session, book))}
              >
                Retry saving
              </button>
            </>
          )}
          <p>
            Changes are in memory only. Print a copy before leaving this page.
          </p>
          <button type='button' onClick={() => window.print()}>
            Print this program
          </button>
        </div>
      )}
      <Worksheet
        plan={plan}
        schedule={schedule}
        update={update}
        switchProgram={(id) => update(book.plans[id])}
      />
    </div>
  );
}

function Worksheet({
  plan,
  schedule,
  update,
  switchProgram,
}: Props & {
  plan: Plan;
  update: (next: Plan) => void;
  switchProgram: (id: Plan['program']) => void;
}) {
  const program = programs[plan.program];
  const track = program.tracks.find(({ id }) => id === plan.track);
  const progress = useMemo(() => getProgress(plan), [plan]);
  const [calendar] = useState(() => semesterChoices(new Date(), schedule));
  const [residency, setResidency] = useState<Residency>();
  const [message, setMessage] = useState('');
  const [draft, setDraft] = useState({ query: '', courseId: '' });
  const select = (courseId: string) => setDraft({ query: '', courseId });
  const search = useRef<HTMLInputElement>(null);

  function change(next: Plan, announcement: string) {
    update(next);
    setMessage(announcement);
  }

  return (
    <>
      <div className={styles.settings}>
        <div className={styles.pair}>
          <label>
            Program
            <select
              value={plan.program}
              onChange={(event) => {
                select('');
                setMessage('');
                switchProgram(
                  programLabels[event.currentTarget.selectedIndex].value,
                );
              }}
            >
              {programLabels.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            {plan.program === 'cs' ? 'Specialization' : 'Track'}
            <select
              value={plan.track}
              onChange={(event) => {
                select('');
                change(
                  { ...plan, track: event.currentTarget.value },
                  'Requirements updated. Courses kept.',
                );
              }}
            >
              {program.tracks.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <CreditKey progress={progress} credits={program.credits} />
      </div>
      <p className={styles.printOnly}>
        {program.name}, {track?.name}
        {residency &&
          `, ${residencies.find((entry) => entry.value === residency)?.label}`}
      </p>
      <div className={styles.columns}>
        <section aria-labelledby='semesters'>
          <div className={styles.timelineHeading}>
            <h2 id='semesters' className={tools.sectionTitle}>
              Semester plan
            </h2>
            <button
              type='button'
              className={styles.jump}
              onClick={() => document.getElementById('requirements')?.focus()}
            >
              <IconListCheck aria-hidden size={18} /> Requirements
            </button>
          </div>
          <CoursePicker
            key={`${plan.program}-${plan.track}`}
            {...{ plan, progress, calendar, change, draft, setDraft, search }}
          />
          <p className={styles.feedback} role='status' aria-atomic='true'>
            {message}
          </p>
          <Timeline
            key={plan.program}
            {...{
              plan,
              schedule,
              residency,
              calendar,
              change,
              progress,
              select,
            }}
          />
          {schedule?.terms.length ? (
            <label className={styles.residency}>
              Residency for estimates
              <select
                value={residency ?? ''}
                onChange={(event) =>
                  setResidency(
                    residencies[event.currentTarget.selectedIndex - 1]?.value,
                  )
                }
              >
                <option value=''>No estimates</option>
                {residencies.map(({ label, value }) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <p className={styles.caption}>
              Tuition estimates are unavailable. You can still plan courses.
            </p>
          )}
          <p className={styles.caption}>
            {residency &&
              'Estimates use all credits in a semester and one mandatory fee. '}
            Check the <a href='/schedule'>schedule</a> for offerings and{' '}
            <a href='/costs'>costs</a> for published rates.
          </p>
          <div className={styles.tools}>
            <button type='button' onClick={() => window.print()}>
              Print plan
            </button>
            {plan.items.length > 0 && (
              <button
                type='button'
                onClick={() => {
                  if (
                    window.confirm(
                      'Remove every course from this program? Your other programs will not change.',
                    )
                  ) {
                    change(
                      { ...plan, items: [] },
                      'Courses cleared for this program.',
                    );
                    search.current?.focus();
                  }
                }}
              >
                Clear plan
              </button>
            )}
          </div>
        </section>
        <Requirements plan={plan} progress={progress} choose={select} />
      </div>
    </>
  );
}
