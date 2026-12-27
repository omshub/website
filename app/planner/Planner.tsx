'use client';

import { IconListCheck } from '@tabler/icons-react';
import tools from '@/components/StudentTools.module.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { TuitionSchedule } from '@/lib/studentResources';
import { programs as programLabels, residencies } from '../costs/format';
import type { Residency } from '../costs/pricing';
import { getProgress, programs, type Plan } from './_lib';
import { useAuth } from '@/context/AuthContext';
import { currentPlan, editPlan } from './storage';
import { useGuestNotebook, type GuestNotebook } from './useGuestNotebook';
import { usePrivatePlans, type PrivatePlans } from './usePrivatePlans';
import PlanShelf from './PlanShelf';
import { PlanLinkBoundary, SharePlan } from './PlanSharing';
import { CreditKey, Requirements } from './Requirements';
import { Timeline, semesterChoices } from './Timeline';
import CoursePicker from './CoursePicker';
import PlanCost, { pricePlan } from './PlanCost';
import styles from './planner.module.css';

type Props = { schedule: TuitionSchedule | null };

export default function Planner(props: Props) {
  const auth = useAuth();
  const owner = auth?.loading ? undefined : auth?.user?.id;
  const guest = useGuestNotebook();
  return <Account key={owner} owner={owner} guest={guest} {...props} />;
}

type AccountProps = Props & { owner: string | undefined; guest: GuestNotebook };

function Account(props: AccountProps) {
  const profile = usePrivatePlans(props.owner);
  const { session, saving } = props.guest;
  const warn =
    saving ||
    profile.unsaved ||
    profile.action === 'create' ||
    (!!session && session.status !== 'ready' && session.status !== 'tab');
  useEffect(() => {
    if (!warn) return;
    function prevent(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener('beforeunload', prevent);
    return () => window.removeEventListener('beforeunload', prevent);
  }, [warn]);

  return (
    <PlanLinkBoundary
      onCopy={(plan) => {
        props.guest.copy(plan);
        if (profile.active && !profile.busy && !profile.unsaved)
          profile.leave();
      }}
    >
      <Workspace {...props} profile={profile} />
    </PlanLinkBoundary>
  );
}

function Workspace({
  schedule,
  guest,
  profile,
  owner,
}: AccountProps & { profile: PrivatePlans }) {
  useEffect(guest.activate, [guest.activate]);
  if (!guest.session) {
    return <p>Enable JavaScript to build and save a plan in this browser.</p>;
  }
  const { book } = guest.session;
  const { active } = profile;
  const plan = active?.plan ?? currentPlan(book);
  const key = active
    ? `private-${profile.generation}`
    : `guest-${guest.generation}-${book.copy ?? ''}`;
  return (
    <div data-clarity-mask='true' data-nosnippet=''>
      <PlanShelf
        key={`${key}-${active?.name ?? ''}`}
        guest={guest}
        profile={profile}
        signedIn={!!owner}
      />
      <div inert={!!profile.action}>
        <Worksheet
          key={key}
          plan={plan}
          schedule={schedule}
          update={
            active ? profile.edit : (next) => guest.write(editPlan(book, next))
          }
          switchProgram={
            active || book.copy !== undefined
              ? undefined
              : (id) => guest.write({ ...book, active: id })
          }
        />
      </div>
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
  switchProgram?: (id: Plan['program']) => void;
}) {
  const program = programs[plan.program];
  const track = program.tracks.find(({ id }) => id === plan.track);
  const progress = useMemo(() => getProgress(plan), [plan]);
  const [calendar] = useState(() => semesterChoices(new Date(), schedule));
  const [residency, setResidency] = useState<Residency>();
  const estimate = useMemo(
    () => pricePlan(plan, schedule, residency),
    [plan, schedule, residency],
  );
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
              disabled={!switchProgram}
              onChange={(event) => {
                select('');
                setMessage('');
                switchProgram?.(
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
          <PlanCost
            estimate={estimate}
            available={!!schedule?.terms.length}
            residency={residency}
            setResidency={setResidency}
          />
          <Timeline
            key={plan.program}
            semesters={estimate.semesters}
            showEstimates={!!residency}
            {...{ plan, calendar, change, progress, select }}
          />
          <p className={styles.caption}>
            Check the <a href='/schedule'>schedule</a> for offerings and{' '}
            <a href='/costs'>costs</a> for published rates.
          </p>
          <div className={styles.tools}>
            <button type='button' onClick={() => window.print()}>
              Print plan
            </button>
            <SharePlan plan={plan} />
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
