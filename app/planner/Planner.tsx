'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { usePrivatePlanAccess } from '@/context/PrivatePlanAccess';
import { currentPlan, editPlan } from './storage';
import { useGuestNotebook, type GuestNotebook } from './useGuestNotebook';
import { usePrivatePlans, type PrivatePlans } from './usePrivatePlans';
import PlanShelf from './PlanShelf';
import { PlanLinkBoundary, SharePlan } from './PlanSharing';
import Worksheet, { type PlannerData } from './Worksheet';

export default function Planner(data: PlannerData) {
  const auth = useAuth();
  const privatePlans = usePrivatePlanAccess();
  const owner =
    !privatePlans || auth?.loading || auth?.user?.is_anonymous
      ? undefined
      : auth?.user?.id;
  const guest = useGuestNotebook();
  const [generation, setGeneration] = useState(0);
  useEffect(() => {
    if (!owner) return;
    function forget(event: PageTransitionEvent) {
      if (event.persisted) setGeneration((previous) => previous + 1);
    }
    window.addEventListener('pagehide', forget);
    return () => window.removeEventListener('pagehide', forget);
  }, [owner]);
  return (
    <Account
      key={`${owner}-${generation}`}
      owner={owner}
      guest={guest}
      data={data}
    />
  );
}

type AccountProps = {
  owner: string | undefined;
  guest: GuestNotebook;
  data: PlannerData;
};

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
      workloads={props.data.workloads}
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
  data,
  guest,
  profile,
  owner,
}: AccountProps & { profile: PrivatePlans }) {
  useEffect(guest.activate, [guest.activate]);
  if (!guest.session) {
    return (
      <p className='m-0'>
        Enable JavaScript to build and save a plan in this browser.
      </p>
    );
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
          browserPlan={!active}
          {...data}
          actions={<SharePlan plan={plan} workloads={data.workloads} />}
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
