'use client';

import { Modal } from '@mantine/core';
import { IconLink } from '@tabler/icons-react';
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import tools from '@/components/StudentTools.module.css';
import { programs as labels } from '../costs/format';
import { getTermLabel } from '../schedule/_lib/semesters';
import { programs, type Plan, type PlanItem } from './_lib';
import { isOff } from './_lib/study';
import { courseHours, studyLoad, type Workloads } from './_lib/workload';
import { readPlanLink, shareSnapshot } from './planLink';
import { catalog } from './storage';
import styles from './sharing.module.css';

type SnapshotProps = { plan: Plan; workloads?: Workloads };

function Snapshot({ plan, workloads = {} }: SnapshotProps) {
  const program = programs[plan.program];
  const track = program.tracks.find(({ id }) => id === plan.track);
  const terms: Record<string, PlanItem[]> = {};
  for (const term of plan.study?.breaks ?? []) terms[term] = [];
  for (const term of plan.study?.openSummers ?? []) terms[term] = [];
  for (const term of Object.keys(plan.study?.targets ?? {})) terms[term] = [];
  for (const item of plan.items) {
    (terms[item.term] ??= []).push(item);
  }
  return (
    <div className={styles.snapshot}>
      <p>
        <strong>
          {labels.find(({ value }) => value === plan.program)?.label}
        </strong>
        {' · '}
        {program.name}
      </p>
      <p>
        {plan.program === 'cs' ? 'Specialization' : 'Track'}: {track?.name}
      </p>
      <p>
        The schedule stays fixed. Weekly estimates use current student averages
        and can change. Totals exclude courses without an average.
      </p>
      {plan.study && (
        <p>
          Start: {getTermLabel(plan.study.start)} · Pace: {plan.study.pace}{' '}
          {plan.study.pace === 1 ? 'course' : 'courses'} per semester.{' '}
          {plan.study.skipSummers
            ? 'Unlisted summers are off. Other unlisted semesters are open.'
            : 'Unlisted semesters are open.'}
        </p>
      )}
      <dl>
        {Object.entries(terms)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([term, items]) => {
            const target = plan.study?.targets?.[term];
            const off = isOff(plan.study, term);
            const goal = target && (
              <dd>
                {off ? 'Saved course goal' : 'Course goal'}: {target}
              </dd>
            );
            if (!items.length)
              return (
                <div key={term} className={styles.semester}>
                  <dt>{getTermLabel(term)}</dt>
                  <dd>
                    {off
                      ? 'Semester off'
                      : plan.study?.openSummers?.includes(term)
                        ? 'Open summer · No courses placed'
                        : 'No courses placed'}
                  </dd>
                  {goal}
                </div>
              );
            const { known, label } = studyLoad(items, workloads);
            return (
              <div key={term} className={styles.semester}>
                <dt>{getTermLabel(term)}</dt>
                {goal}
                <dd>
                  <b>{label}</b> · Averages: {known} of {items.length}{' '}
                  {items.length === 1 ? 'course' : 'courses'}
                </dd>
                {items.map(({ courseId: id }) => (
                  <dd key={id}>
                    <strong translate='no'>{catalog[id].code}</strong>{' '}
                    {catalog[id].title} · {courseHours(workloads[id])}
                  </dd>
                ))}
              </div>
            );
          })}
      </dl>
    </div>
  );
}

function CopyLink({ hash, close }: { hash: string; close: () => void }) {
  const [status, setStatus] = useState<
    'ready' | 'copying' | 'copied' | 'manual'
  >('ready');
  const link = `${window.location.origin}/planner${hash}`;

  async function copy() {
    setStatus('copying');
    try {
      await navigator.clipboard.writeText(link);
      setStatus('copied');
    } catch {
      setStatus('manual');
    }
  }

  return (
    <>
      <div className={styles.actions}>
        <button
          type='button'
          className={styles.primary}
          onClick={copy}
          disabled={status === 'copying'}
        >
          {status === 'copying' ? 'Copying…' : 'Copy link'}
        </button>
        <button type='button' onClick={close}>
          {status === 'copied' ? 'Done' : 'Cancel'}
        </button>
      </div>
      <p role='status'>
        {status === 'copied' && 'Link copied.'}
        {status === 'manual' &&
          'Couldn’t copy the link. Copy the selected text instead.'}
      </p>
      {status === 'manual' && (
        <label className={styles.manual}>
          Share link
          <input
            type='text'
            name='share-link'
            autoComplete='off'
            spellCheck={false}
            readOnly
            value={link}
            ref={(input) => input?.focus()}
            onFocus={(event) => event.currentTarget.select()}
          />
        </label>
      )}
    </>
  );
}

export function SharePlan({ plan, workloads }: SnapshotProps) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const share = open && shareSnapshot(plan);
  return (
    <>
      <button
        type='button'
        aria-haspopup='dialog'
        onClick={() => setOpen(true)}
      >
        <IconLink aria-hidden size={18} /> Share plan
      </button>
      <Modal
        opened={open}
        onClose={close}
        title='Share plan'
        closeButtonProps={{ 'aria-label': 'Close sharing' }}
        classNames={{
          root: styles.modal,
          content: tools.drawer,
          title: tools.drawerTitle,
          header: tools.drawerHeader,
          close: tools.close,
        }}
        size='lg'
        centered
      >
        {open && (
          <div
            className={styles.preview}
            data-clarity-mask='true'
            data-nosnippet=''
          >
            {share ? (
              <>
                <p>
                  Anyone with the link can see this snapshot. You can’t revoke
                  it, and later edits won’t change it.
                </p>
                <p>
                  Only the program,{' '}
                  {plan.program === 'cs' ? 'specialization' : 'track'},
                  {plan.study && ' start, pace, breaks,'}
                  {plan.study?.skipSummers && ' summer settings,'}
                  {plan.study?.targets && ' course goals,'} semesters and course
                  codes below are in the link. Completed courses appear without
                  their status.
                </p>
                <Snapshot plan={share.snapshot} workloads={workloads} />
                <CopyLink key={share.hash} hash={share.hash} close={close} />
              </>
            ) : (
              <p role='alert'>
                {plan.items.length || plan.study
                  ? 'Couldn’t create a link. Check your courses and semesters or print the plan instead.'
                  : 'Add a course to a semester before sharing your plan.'}
              </p>
            )}
          </div>
        )}
      </Modal>
    </>
  );
}

function subscribe(notify: () => void) {
  window.addEventListener('hashchange', notify);
  window.addEventListener('popstate', notify);
  window.addEventListener('pageshow', notify);
  return () => {
    window.removeEventListener('hashchange', notify);
    window.removeEventListener('popstate', notify);
    window.removeEventListener('pageshow', notify);
  };
}

export function PlanLinkBoundary({
  children,
  onCopy,
  workloads,
}: {
  children: ReactNode;
  onCopy: (plan: Plan) => void;
  workloads?: Workloads;
}) {
  // The server never sees the fragment. Don't mount a private editor until we know it.
  const hash = useSyncExternalStore(
    subscribe,
    () => window.location.hash,
    () => null,
  );
  const title = useRef<HTMLHeadingElement>(null);
  const leavingSnapshot = useRef(false);
  useEffect(() => {
    if (leavingSnapshot.current) {
      leavingSnapshot.current = false;
      const heading = document.getElementById('planner-title');
      heading?.focus({ preventScroll: true });
      heading?.scrollIntoView({ block: 'start', behavior: 'instant' });
    } else {
      title.current?.focus();
    }
  }, [hash]);

  if (hash === null) return <p>Enable JavaScript to view or edit a plan.</p>;
  if (
    !hash ||
    hash === '#saved' ||
    hash === '#requirements' ||
    hash === '#semesters' ||
    hash === '#plan-cost'
  ) {
    return children;
  }

  const plan = readPlanLink(hash);
  function leave(copy?: Plan) {
    if (window.location.hash !== hash) return;
    if (copy) onCopy(copy);
    leavingSnapshot.current = true;
    window.history.replaceState(null, '', '/planner');
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  }

  return (
    <section
      className={styles.reader}
      aria-labelledby='shared-plan'
      data-clarity-mask='true'
      data-nosnippet=''
    >
      <h2
        className={tools.sectionTitle}
        id='shared-plan'
        ref={title}
        tabIndex={-1}
      >
        {plan ? 'Shared plan · Read only' : 'This plan link doesn’t work'}
      </h2>
      {plan ? (
        <>
          <p>
            This is a snapshot. You don’t need to sign in. Nothing has been
            saved to your planner.
          </p>
          <Snapshot plan={plan} workloads={workloads} />
          <p>
            Make a separate copy on this device to edit it. Your existing plans
            won’t change.
          </p>
        </>
      ) : (
        <p>
          Ask the sender for a new link or check that you copied the whole
          address.
        </p>
      )}
      <div className={styles.actions}>
        {plan && (
          <button
            type='button'
            className={styles.primary}
            onClick={() => leave(plan)}
          >
            Make a copy on this device
          </button>
        )}
        {plan && (
          <button type='button' onClick={() => window.print()}>
            Print shared plan
          </button>
        )}
        <button type='button' onClick={() => leave()}>
          Open my planner
        </button>
      </div>
    </section>
  );
}
