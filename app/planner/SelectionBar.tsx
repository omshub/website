import { Modal } from '@mantine/core';
import { useState } from 'react';
import type { TuitionSchedule } from '@/lib/studentResources';
import { money } from '../costs/format';
import type { Residency } from '../costs/pricing';
import { getTermLabel } from '../schedule/_lib/semesters';
import type { Plan } from './_lib';
import { gaps, place } from './_lib/placement';
import { terms } from './_lib/study';
import { studyLoad, type Workloads } from './_lib/workload';
import { pricePlan } from './PlanCost';
import { catalog } from './storage';
import type { Placement } from './usePlacement';
import {
  actions,
  DragHandle,
  PlanButton,
  plannerModal,
  PlanLabel,
  PlanSelect,
} from './PlannerControls';

type Props = {
  placement: Placement;
  ids: ReadonlySet<string>;
  plan: Plan;
  year: string;
  preferred: string;
  schedule: TuitionSchedule | null;
  residency?: Residency;
  workloads: Workloads;
  samePlace: boolean;
};

export function ChooseSpot({
  placement,
  ids,
  plan,
  year,
  preferred,
  schedule,
  residency,
  workloads,
  first,
}: Omit<Props, 'samePlace'> & { first: string }) {
  const [term, setTerm] = useState(() => {
    const open = terms.filter((value) => !plan.study?.breaks.includes(value));
    return (
      (open.includes(preferred) && preferred) ||
      open.find((value) => value.slice(0, 4) >= year) ||
      open.at(-1) ||
      ''
    );
  });
  const [before, setBefore] = useState('');
  const others = gaps(plan, ids, term);
  const index = before
    ? others.findIndex(({ courseId }) => courseId === before)
    : others.length;
  const next = place(plan, ids, { term, index }, year);
  const projected = pricePlan(next, schedule, residency).semesters.find(
    (entry) => entry.term === term,
  );
  const selected = next.items.filter((item) => ids.has(item.courseId));
  function close() {
    placement.setChoosing(null);
    placement.choosing?.focus();
  }
  return (
    <Modal
      opened
      onClose={close}
      title={
        placement.selection
          ? 'Place selected courses'
          : `Place ${catalog[first].code}`
      }
      centered
      closeButtonProps={{ 'aria-label': 'Close placement' }}
      classNames={plannerModal}
    >
      <div
        className='grid gap-4 wrap-anywhere'
        data-clarity-mask='true'
        data-nosnippet=''
      >
        <p className='m-0'>
          {selected.map(({ courseId }) => catalog[courseId].code).join(', ')}
        </p>
        <PlanLabel>
          Destination semester
          <PlanSelect
            data-autofocus
            value={term}
            onChange={(event) => {
              setTerm(event.currentTarget.value);
              setBefore('');
            }}
          >
            {terms.map((value) => (
              <option
                key={value}
                value={value}
                disabled={plan.study?.breaks.includes(value)}
              >
                {getTermLabel(value)}
                {plan.study?.breaks.includes(value) ? ' · Off' : ''}
              </option>
            ))}
          </PlanSelect>
        </PlanLabel>
        <div>
          <PlanLabel>
            Position
            <PlanSelect
              value={before}
              aria-describedby={before ? 'placement-target' : undefined}
              onChange={(event) => setBefore(event.currentTarget.value)}
            >
              {others.map(({ courseId }) => (
                <option key={courseId} value={courseId}>
                  Before {catalog[courseId].code}
                </option>
              ))}
              <option value=''>
                {others.length ? 'At the end' : 'First in semester'}
              </option>
            </PlanSelect>
          </PlanLabel>
          {before && (
            <p
              id='placement-target'
              className='m-0 mt-1 text-sm/normal text-st-muted'
            >
              {catalog[before].title}
            </p>
          )}
        </div>
        <p className='m-0' aria-live='polite'>
          {!term || plan.study?.breaks.includes(term)
            ? 'Reopen a semester before placing courses.'
            : next === plan
              ? 'Already in this position.'
              : projected && (
                  <>
                    {projected.credits} credits ·{' '}
                    {studyLoad(projected.items, workloads).label}
                    {residency &&
                      (projected.total == null
                        ? ' · Estimate unavailable'
                        : ` · Estimated ${money(projected.total)}`)}
                  </>
                )}
        </p>
        <div className={actions}>
          <PlanButton
            primary
            disabled={next === plan}
            onClick={() => placement.commit(first, ids, { term, index })}
          >
            {term ? `Place in ${getTermLabel(term)}` : 'No open semesters'}
          </PlanButton>
          <PlanButton onClick={close}>Cancel</PlanButton>
        </div>
      </div>
    </Modal>
  );
}

export default function SelectionBar(props: Props) {
  const { ids, placement, plan, samePlace } = props;
  const { dragging, notice } = placement;
  const first = ids.values().next().value;
  const target = dragging?.target;
  const before = target && gaps(plan, ids, target.term)[target.index];
  return (
    <>
      <div
        className='group fixed inset-x-0 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-90 mx-auto flex w-fit max-w-[calc(100%-1rem)] flex-wrap items-center justify-center gap-1 rounded-xl border border-solid border-st-edge bg-st-surface p-1.5 text-sm/normal text-st-brand shadow-[0_4px_18px_#0003] data-[moving=true]:pointer-events-none data-[moving=true]:select-none print:hidden'
        data-moving={!!dragging}
      >
        {first && (
          <DragHandle
            iconSize={21}
            aria-label={`Drag ${ids.size} selected ${ids.size === 1 ? 'course' : 'courses'}`}
            {...placement.grip(first)}
          />
        )}
        <strong className='mx-1.5' aria-live='polite' aria-atomic='true'>
          {ids.size} selected
          {dragging && (
            <span className='block'>
              {target
                ? `${getTermLabel(target.term)} · ${samePlace ? 'Same place' : before ? `Before ${catalog[before.courseId].code}` : 'At end'}`
                : 'Drag to a semester'}
            </span>
          )}
        </strong>
        <PlanButton
          className='px-1.5! group-data-[moving=true]:hidden'
          onClick={placement.exit}
        >
          {ids.size ? 'Clear' : 'Cancel'}
        </PlanButton>
        <PlanButton
          className='px-3! group-data-[moving=true]:hidden'
          aria-haspopup='dialog'
          primary
          disabled={!first}
          onClick={(event) => placement.setChoosing(event.currentTarget)}
        >
          Place
        </PlanButton>
        {notice && (
          <span className='basis-full text-center' aria-live='polite'>
            {notice}
          </span>
        )}
      </div>
      {placement.choosing && first && <ChooseSpot {...props} first={first} />}
    </>
  );
}
