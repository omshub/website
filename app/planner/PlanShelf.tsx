import { useEffect, useState } from 'react';
import { usePrivatePlanAccess } from '@/context/PrivatePlanAccess';
import { hasSupabaseBrowserConfig } from '@/lib/supabase/client';
import { programs, type Plan } from './_lib';
import { currentPlan } from './storage';
import type { GuestNotebook } from './useGuestNotebook';
import type { PrivatePlans } from './usePrivatePlans';
import styles from './planner.module.css';
import shelf from './shelf.module.css';

type Panel = 'list' | 'create' | 'rename' | null;

function BrowserPlans({ guest }: { guest: GuestNotebook }) {
  const { session, write, saving, reload } = guest;
  if (!session) return null;
  const { book, original, status } = session;
  const { copies, copy } = book;
  return (
    <>
      <div className={shelf.row}>
        {copies?.length ? (
          <label>
            Browser plan
            <select
              value={copy ?? ''}
              onChange={(event) => {
                const value = event.currentTarget.value;
                write({
                  ...book,
                  copy: value === '' ? undefined : Number(value),
                });
              }}
            >
              <option value=''>My programs</option>
              {copies.map((plan, index) => (
                <option key={index} value={index}>
                  Copy {index + 1} · {programs[plan.program].name}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <strong>Browser plan</strong>
        )}
        <span aria-live='polite'>
          {saving
            ? 'Saving…'
            : status === 'ready' &&
              (original
                ? 'Saved in this browser'
                : 'Autosaves in this browser')}
        </span>
        {copies && copy !== undefined && (
          <button
            type='button'
            onClick={() => {
              if (
                window.confirm(
                  'Delete this browser copy? Your other plans will not change.',
                )
              ) {
                write({
                  ...book,
                  copy: undefined,
                  copies: copies.filter((_, index) => index !== copy),
                });
              }
            }}
          >
            Delete browser copy
          </button>
        )}
      </div>
      {status !== 'ready' && (
        <div className={styles.notice} role='alert'>
          {status === 'damaged' && (
            <>
              Some saved data couldn’t be read. Review the recovered courses in
              each program. The original data has not been overwritten.{' '}
              <button
                type='button'
                disabled={saving}
                onClick={() => {
                  if (
                    window.confirm(
                      'Replace the damaged browser notebook with the recovered plans shown here?',
                    )
                  )
                    write(book, true);
                }}
              >
                Save recovered plans
              </button>
            </>
          )}
          {status === 'changed' && (
            <>
              Plans changed in another tab. The other copy has not been
              overwritten.{' '}
              <button
                type='button'
                disabled={saving}
                onClick={() => {
                  if (
                    window.confirm(
                      'Discard the plans in this tab and load the latest browser plans?',
                    )
                  )
                    reload();
                }}
              >
                Load browser plans
              </button>
            </>
          )}
          {(status === 'unavailable' || status === 'tab') && (
            <>
              {status === 'tab'
                ? 'Saved only in this tab. Closing it can erase your changes.'
                : 'Browser storage is unavailable.'}{' '}
              <button
                type='button'
                disabled={saving}
                onClick={() => write(book)}
              >
                Retry saving
              </button>
            </>
          )}
          {status !== 'tab' && (
            <p>
              Changes are in memory only. Print a copy before leaving this page.
            </p>
          )}
          <button type='button' onClick={() => window.print()}>
            Print this program
          </button>
        </div>
      )}
    </>
  );
}

function NamePlan({
  mode,
  profile,
  plan,
  close,
}: {
  mode: 'create' | 'rename';
  profile: PrivatePlans;
  plan: Plan;
  close: () => void;
}) {
  const creating = mode === 'create';
  return (
    <form
      className={shelf.form}
      onSubmit={(event) => {
        event.preventDefault();
        const name = new FormData(event.currentTarget).get('planName');
        if (typeof name !== 'string' || !name.trim() || profile.busy) return;
        if (creating) void profile.create(name.trim(), plan);
        else void profile.rename(name.trim());
      }}
    >
      {creating && (
        <p>
          Save this program, courses, completion, shortlist and weekly target to
          your account. Edits to the private copy will sync across devices. Your
          browser plan stays here.
        </p>
      )}
      <div className={shelf.row}>
        <label>
          Plan name
          <input
            type='text'
            name='planName'
            autoComplete='off'
            maxLength={80}
            required
            pattern='.*\S.*'
            title='Enter a name, not just spaces'
            defaultValue={creating ? '' : profile.active?.name}
          />
        </label>
        <button
          className={styles.primary}
          type='submit'
          disabled={profile.busy || (!creating && profile.unsaved)}
        >
          {creating ? 'Create private plan' : 'Save name'}
        </button>
        <button type='button' disabled={profile.busy} onClick={close}>
          Cancel
        </button>
      </div>
    </form>
  );
}

export default function PlanShelf({
  guest,
  profile,
  signedIn,
}: {
  guest: GuestNotebook;
  profile: PrivatePlans;
  signedIn: boolean;
}) {
  const [panel, setPanel] = useState<Panel>(null);
  const { active, action, busy, error, expired, refresh, plans } = profile;
  const account = signedIn && !expired;
  const privatePlans = usePrivatePlanAccess();
  useEffect(() => {
    function saved() {
      if (window.location.hash !== '#saved') return;
      if (account) {
        window.history.replaceState(
          window.history.state,
          '',
          window.location.pathname + window.location.search,
        );
        setPanel('list');
        void refresh();
      }
    }
    saved();
    window.addEventListener('hashchange', saved);
    return () => window.removeEventListener('hashchange', saved);
  }, [account, refresh]);
  if (!guest.session) return null;
  const plan = active?.plan ?? currentPlan(guest.session.book);
  return (
    <section id='saved' aria-label='Plan storage' className={shelf.shelf}>
      <div className={shelf.bar}>
        {active ? (
          <div className={shelf.row}>
            <strong>Private · {active.name}</strong>
            <span aria-live='polite'>
              {active.state === 'saved'
                ? 'Saved to your account'
                : busy
                  ? 'Saving…'
                  : 'Not saved'}
            </span>
          </div>
        ) : (
          <BrowserPlans guest={guest} />
        )}
        {account && (
          <div className={shelf.row}>
            {active && (
              <button type='button' disabled={busy} onClick={profile.leave}>
                Browser plan
              </button>
            )}
            <button
              type='button'
              disabled={busy}
              aria-expanded={panel === 'list'}
              onClick={() => {
                if (panel === 'list') setPanel(null);
                else {
                  setPanel('list');
                  void refresh();
                }
              }}
            >
              My plans
            </button>
            <button
              type='button'
              disabled={busy || !!plan.study}
              aria-expanded={panel === 'create'}
              onClick={() => setPanel('create')}
            >
              Save a private copy
            </button>
            {plan.study && (
              <span>
                Private copies don’t support start, pace, course goals or
                breaks. Keep this plan in your browser or share a snapshot.
              </span>
            )}
            {active && (
              <>
                <button
                  type='button'
                  disabled={busy || profile.unsaved}
                  onClick={() => setPanel('rename')}
                >
                  Rename
                </button>
                <button
                  type='button'
                  disabled={busy || profile.unsaved}
                  onClick={profile.remove}
                >
                  Delete
                </button>
              </>
            )}
          </div>
        )}
        {!privatePlans ? (
          <span>Profile saving is unavailable, even if you sign in.</span>
        ) : (
          !signedIn &&
          hasSupabaseBrowserConfig() && (
            <span>Sign in to save private plans across devices.</span>
          )
        )}
      </div>
      {active && !busy && profile.unsaved && (
        <div className={styles.notice} role='alert'>
          {active.state === 'failed' ? (
            <>
              Changes are in memory only. Keep this tab open and retry when
              private plans are available.{' '}
              <button type='button' onClick={profile.retry}>
                Retry saving
              </button>
            </>
          ) : active.state === 'deleted' ? (
            'This private plan was deleted elsewhere. Save a private copy to keep these changes.'
          ) : (
            <>
              This private plan changed elsewhere. Save a private copy to keep
              your edits or load the latest version.{' '}
              <button
                type='button'
                onClick={() => void profile.open(active.id)}
              >
                Load latest version
              </button>
            </>
          )}
        </div>
      )}
      {error && (
        <p className={styles.notice} role='alert'>
          {error}
        </p>
      )}
      {action && (
        <p aria-live='polite'>
          {action === 'list' || action === 'open'
            ? 'Loading private plans…'
            : 'Saving changes…'}
        </p>
      )}
      {account && panel === 'list' && (
        <div className={shelf.list}>
          <div className={shelf.row}>
            <strong>Private plans</strong>
            <button
              type='button'
              disabled={busy}
              onClick={() => void refresh()}
            >
              Refresh list
            </button>
          </div>
          {plans?.length === 0 && (
            <p>
              No private plans yet. Save a private copy of this program to
              start.
            </p>
          )}
          {plans?.map(({ id, name, updatedAt }) => (
            <div key={id} className={shelf.row}>
              <button
                type='button'
                disabled={busy}
                onClick={() => void profile.open(id)}
              >
                Open {name}
              </button>
              <time dateTime={updatedAt}>
                {new Date(updatedAt).toLocaleString()}
              </time>
            </div>
          ))}
        </div>
      )}
      {account &&
        ((!plan.study && panel === 'create') || panel === 'rename') && (
          <NamePlan
            key={panel}
            plan={plan}
            mode={panel}
            profile={profile}
            close={() => setPanel(null)}
          />
        )}
      <details className={shelf.help}>
        <summary>Where is my plan saved?</summary>
        <p>
          Browser plans stay on this device, even after sign-out. Anyone using
          this browser can see them. Clearing site data removes them. Signing in
          does not upload them.
        </p>
        {privatePlans && (
          <p>
            Save a private copy to sync just the selected program. Only your
            account can open private plans. Residency, tuition and workload
            estimates are not saved.
          </p>
        )}
        <p>
          Anyone with a share link can read its course schedule. Deleting a plan
          won’t revoke a link you shared.
        </p>
      </details>
    </section>
  );
}
