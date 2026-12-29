import { useCallback, useEffect, useRef, useState } from 'react';
import type { Plan } from './_lib';
import {
  createPlan,
  deletePlan,
  listPlans,
  openPlan,
  PlanError,
  renamePlan,
  updatePlan,
  type PlanSummary,
  type SavedPlan,
} from './profile';

type Active = SavedPlan & {
  state: 'saved' | 'dirty' | 'saving' | 'failed' | 'conflict' | 'deleted';
};
type Action = 'list' | 'open' | 'create' | 'rename' | 'delete';

export interface PrivatePlans {
  active: Active | null;
  plans: PlanSummary[] | null;
  busy: boolean;
  action: Action | null;
  error: string;
  expired: boolean;
  generation: number;
  unsaved: boolean;
  edit: (plan: Plan) => void;
  retry: () => void;
  refresh: () => Promise<void>;
  open: (id: string) => void;
  create: (name: string, plan: Plan) => void;
  rename: (name: string) => void;
  remove: () => void;
  leave: () => void;
}

function samePlan(submitted: Plan, saved: Plan) {
  return (
    !submitted.study &&
    !saved.study &&
    submitted.program === saved.program &&
    submitted.track === saved.track &&
    submitted.target === saved.target &&
    submitted.shortlist?.length === saved.shortlist?.length &&
    !submitted.shortlist?.some(
      (id, index) => id !== saved.shortlist?.[index],
    ) &&
    submitted.items.length === saved.items.length &&
    submitted.items.every((item, index) => {
      const other = saved.items[index];
      return (
        item.courseId === other.courseId &&
        item.term === other.term &&
        item.completed === other.completed
      );
    })
  );
}

// Mounted with the authenticated user ID as its React key. No private data
// survives a change of account, including responses to outstanding requests.
export function usePrivatePlans(owner: string | undefined): PrivatePlans {
  const [active, setActive] = useState<Active | null>(null);
  const [plans, setPlans] = useState<PlanSummary[] | null>(null);
  const [action, setAction] = useState<Action | null>(null);
  const [error, setError] = useState('');
  const [expired, setExpired] = useState(false);
  const [generation, setGeneration] = useState(0);
  const writing = useRef(false);
  const pending = useRef(false);
  const unsaved = !!active && active.state !== 'saved';
  const busy =
    !!action || active?.state === 'saving' || active?.state === 'dirty';

  const failure = useCallback((reason: unknown) => {
    const status = reason instanceof PlanError ? reason.status : 0;
    if (status === 401 || status === 403) {
      setExpired(true);
      setActive(null);
      setPlans(null);
      setError(
        'Your session changed. Sign out, then sign in again to open private plans.',
      );
    }
    return status;
  }, []);

  useEffect(() => {
    if (!owner || active?.state !== 'dirty' || writing.current) return;
    writing.current = true;
    setActive({ ...active, state: 'saving' });
    void updatePlan(owner, active.id, active.revision, active.plan).then(
      (result) => {
        writing.current = false;
        setPlans(null);
        setActive((latest) => {
          if (!latest || latest.id !== active.id) return latest;
          if (latest.plan !== active.plan)
            return { ...result, plan: latest.plan, state: 'dirty' };
          return {
            ...result,
            plan:
              result.id === active.id && samePlan(active.plan, result.plan)
                ? active.plan
                : result.plan,
            state: 'saved',
          };
        });
      },
      (reason) => {
        writing.current = false;
        const status = failure(reason);
        setActive(
          (latest) =>
            latest && {
              ...latest,
              state:
                status === 409
                  ? 'conflict'
                  : status === 404
                    ? 'deleted'
                    : 'failed',
            },
        );
      },
    );
  }, [active, owner, failure]);

  function retry() {
    setActive((latest) =>
      latest?.state === 'failed' ? { ...latest, state: 'dirty' } : latest,
    );
  }

  useEffect(() => {
    window.addEventListener('online', retry);
    return () => window.removeEventListener('online', retry);
  }, []);

  function edit(plan: Plan) {
    setActive(
      (latest) =>
        latest && {
          ...latest,
          plan,
          state: latest.state === 'saved' ? 'dirty' : latest.state,
        },
    );
  }

  const run = useCallback(
    async (kind: Action, work: (id: string) => Promise<void>) => {
      if (!owner || expired || pending.current || writing.current) return;
      pending.current = true;
      setAction(kind);
      setError('');
      try {
        await work(owner);
      } catch (reason) {
        const status = failure(reason);
        if (status === 401 || status === 403) return;
        if (status === 409 || status === 404) {
          if (kind === 'rename' || kind === 'delete') {
            setActive(
              (latest) =>
                latest && {
                  ...latest,
                  state: status === 409 ? 'conflict' : 'deleted',
                },
            );
          }
          setPlans(null);
          setError('The saved plan changed or was removed. Refresh your list.');
        } else if (status === 503) {
          setError('Private plans are unavailable. Try again later.');
        } else if (kind === 'create') {
          setError(
            'Could not confirm the new plan. Check My plans before trying again.',
          );
        } else {
          setError(
            'Could not access private plans. Check your connection and try again.',
          );
        }
      } finally {
        pending.current = false;
        setAction(null);
      }
    },
    [owner, expired, failure],
  );

  const refresh = useCallback(
    () =>
      run('list', async (id) => {
        setPlans(await listPlans(id));
      }),
    [run],
  );

  function select(saved: SavedPlan | null) {
    setPlans(null);
    setError('');
    setActive(saved && { ...saved, state: 'saved' });
    setGeneration((value) => value + 1);
  }

  function open(id: string) {
    if (
      unsaved &&
      !window.confirm(
        'Discard your unsaved changes and open the saved version?',
      )
    )
      return;
    return run('open', async (user) => select(await openPlan(user, id)));
  }

  function create(name: string, plan: Plan) {
    return run('create', async (user) =>
      select(await createPlan(user, name, plan)),
    );
  }

  function rename(name: string) {
    if (!active || unsaved) return;
    return run('rename', async (user) => {
      const saved = await renamePlan(user, active.id, active.revision, name);
      setActive({ ...saved, state: 'saved' });
      setPlans(null);
    });
  }

  function remove() {
    if (
      !active ||
      unsaved ||
      !window.confirm(
        `Delete “${active.name}” from your account? This cannot be undone.`,
      )
    )
      return;
    return run('delete', async (user) => {
      await deletePlan(user, active.id, active.revision);
      select(null);
    });
  }

  function leave() {
    if (
      !unsaved ||
      window.confirm(
        'Discard your unsaved private changes and return to the browser plan?',
      )
    )
      select(null);
  }

  return {
    active,
    plans,
    busy,
    action,
    error,
    expired,
    generation,
    unsaved,
    edit,
    retry,
    refresh,
    open,
    create,
    rename,
    remove,
    leave,
  };
}
