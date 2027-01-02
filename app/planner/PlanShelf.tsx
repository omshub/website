import { useEffect, useState } from 'react';
import { usePrivatePlanAccess } from '@/context/PrivatePlanAccess';
import { hasSupabaseBrowserConfig } from '@/lib/supabase/client';
import { programs, type Plan } from './_lib';
import { currentPlan } from './storage';
import type { GuestNotebook } from './useGuestNotebook';
import type { PrivatePlans } from './usePrivatePlans';
import {
  field,
  notice,
  PlanButton,
  PlanLabel,
  PlanSelect,
} from './PlannerControls';

const row =
  'flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 *:min-w-0 *:max-w-full *:wrap-anywhere [&_button]:text-left [&_button]:whitespace-normal';
const panelFrame =
  'border-0 border-s-3 border-solid border-st-gold bg-st-surface p-3.5';

type Panel = 'list' | 'create' | 'rename' | null;

function BrowserPlans({ guest }: { guest: GuestNotebook }) {
  const { session, write, saving, reload } = guest;
  if (!session) return null;
  const { book, original, status } = session;
  const { copies, copy } = book;
  return (
    <>
      <div className={row}>
        {copies?.length ? (
          <PlanLabel>
            Browser plan
            <PlanSelect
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
            </PlanSelect>
          </PlanLabel>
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
          <PlanButton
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
          </PlanButton>
        )}
      </div>
      {status !== 'ready' && (
        <div className={notice} role='alert'>
          {status === 'damaged' && (
            <>
              Some saved data couldn’t be read. Review the recovered courses in
              each program. The original data has not been overwritten.{' '}
              <PlanButton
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
              </PlanButton>
            </>
          )}
          {status === 'changed' && (
            <>
              Plans changed in another tab. The other copy has not been
              overwritten.{' '}
              <PlanButton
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
              </PlanButton>
            </>
          )}
          {(status === 'unavailable' || status === 'tab') && (
            <>
              {status === 'tab'
                ? 'Saved only in this tab. Closing it can erase your changes.'
                : 'Browser storage is unavailable.'}{' '}
              <PlanButton disabled={saving} onClick={() => write(book)}>
                Retry saving
              </PlanButton>
            </>
          )}
          {status !== 'tab' && (
            <p className='m-0'>
              Changes are in memory only. Print a copy before leaving this page.
            </p>
          )}
          <PlanButton onClick={() => window.print()}>
            Print this program
          </PlanButton>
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
      className={panelFrame}
      onSubmit={(event) => {
        event.preventDefault();
        const name = new FormData(event.currentTarget).get('planName');
        if (typeof name !== 'string' || !name.trim() || profile.busy) return;
        if (creating) void profile.create(name.trim(), plan);
        else void profile.rename(name.trim());
      }}
    >
      {creating && (
        <p className='m-0 mb-2 max-w-[75ch]'>
          Save this program, courses, completion, shortlist and weekly target to
          your account. Edits to the private copy will sync across devices. Your
          browser plan stays here.
        </p>
      )}
      <div className={`${row} mt-2 items-end!`}>
        <PlanLabel>
          Plan name
          <input
            className={`${field} px-3 text-base font-[550]`}
            type='text'
            name='planName'
            autoComplete='off'
            maxLength={80}
            required
            pattern='.*\S.*'
            title='Enter a name, not just spaces'
            defaultValue={creating ? '' : profile.active?.name}
          />
        </PlanLabel>
        <PlanButton
          primary
          className='px-5!'
          type='submit'
          disabled={profile.busy || (!creating && profile.unsaved)}
        >
          {creating ? 'Create private plan' : 'Save name'}
        </PlanButton>
        <PlanButton disabled={profile.busy} onClick={close}>
          Cancel
        </PlanButton>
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
    <section
      id='saved'
      aria-label='Plan storage'
      className='mb-2 flex scroll-mt-20 flex-wrap items-center gap-x-4 gap-y-1 text-sm/normal text-st-muted print:hidden [&_strong]:text-st-ink [&>:not(:first-child,details)]:basis-full'
    >
      <div className='flex min-w-0 flex-auto flex-wrap items-center justify-between gap-x-2 gap-y-1'>
        {active ? (
          <div className={row}>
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
          <div className={row}>
            {active && (
              <PlanButton disabled={busy} onClick={profile.leave}>
                Browser plan
              </PlanButton>
            )}
            <PlanButton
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
            </PlanButton>
            <PlanButton
              disabled={busy || !!plan.study}
              aria-expanded={panel === 'create'}
              onClick={() => setPanel('create')}
            >
              Save a private copy
            </PlanButton>
            {plan.study && (
              <span>
                Private copies don’t support start, pace, course goals or
                breaks. Keep this plan in your browser or share a snapshot.
              </span>
            )}
            {active && (
              <>
                <PlanButton
                  disabled={busy || profile.unsaved}
                  onClick={() => setPanel('rename')}
                >
                  Rename
                </PlanButton>
                <PlanButton
                  disabled={busy || profile.unsaved}
                  onClick={profile.remove}
                >
                  Delete
                </PlanButton>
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
        <div className={notice} role='alert'>
          {active.state === 'failed' ? (
            <>
              Changes are in memory only. Keep this tab open and retry when
              private plans are available.{' '}
              <PlanButton onClick={profile.retry}>Retry saving</PlanButton>
            </>
          ) : active.state === 'deleted' ? (
            'This private plan was deleted elsewhere. Save a private copy to keep these changes.'
          ) : (
            <>
              This private plan changed elsewhere. Save a private copy to keep
              your edits or load the latest version.{' '}
              <PlanButton onClick={() => void profile.open(active.id)}>
                Load latest version
              </PlanButton>
            </>
          )}
        </div>
      )}
      {error && (
        <p className={`${notice} mx-0 mt-0`} role='alert'>
          {error}
        </p>
      )}
      {action && (
        <p className='m-0' aria-live='polite'>
          {action === 'list' || action === 'open'
            ? 'Loading private plans…'
            : 'Saving changes…'}
        </p>
      )}
      {account && panel === 'list' && (
        <div className={panelFrame}>
          <div className={row}>
            <strong>Private plans</strong>
            <PlanButton disabled={busy} onClick={() => void refresh()}>
              Refresh list
            </PlanButton>
          </div>
          {plans?.length === 0 && (
            <p className='m-0'>
              No private plans yet. Save a private copy of this program to
              start.
            </p>
          )}
          {plans?.map(({ id, name, updatedAt }) => (
            <div key={id} className={row}>
              <PlanButton disabled={busy} onClick={() => void profile.open(id)}>
                Open {name}
              </PlanButton>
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
      <details className='open:basis-full [&_p]:m-0 [&_p]:mb-2 [&_p]:max-w-[75ch]'>
        <summary className='min-h-[44px] w-fit cursor-pointer touch-manipulation py-2.5 text-st-link hover:bg-st-subtle'>
          Where is my plan saved?
        </summary>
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
