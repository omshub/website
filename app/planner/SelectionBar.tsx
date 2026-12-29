import { Modal } from '@mantine/core';
import { IconGripVertical } from '@tabler/icons-react';
import { useState } from 'react';
import tools from '@/components/StudentTools.module.css';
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
import styles from './planner.module.css';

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
      classNames={{
        content: tools.drawer,
        title: tools.drawerTitle,
        header: tools.drawerHeader,
        close: tools.close,
      }}
    >
      <div
        className={`${styles.page} ${styles.spot}`}
        data-clarity-mask='true'
        data-nosnippet=''
      >
        <p>
          {selected.map(({ courseId }) => catalog[courseId].code).join(', ')}
        </p>
        <label>
          Destination semester
          <select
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
          </select>
        </label>
        <div>
          <label>
            Position
            <select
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
            </select>
          </label>
          {before && (
            <p id='placement-target' className={styles.caption}>
              {catalog[before].title}
            </p>
          )}
        </div>
        <p aria-live='polite'>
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
        <div className={styles.actions}>
          <button
            type='button'
            className={styles.primary}
            disabled={next === plan}
            onClick={() => placement.commit(first, ids, { term, index })}
          >
            {term ? `Place in ${getTermLabel(term)}` : 'No open semesters'}
          </button>
          <button type='button' onClick={close}>
            Cancel
          </button>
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
      <div className={styles.selection} data-moving={!!dragging}>
        {first && (
          <button
            className={styles.grip}
            type='button'
            aria-label={`Drag ${ids.size} selected ${ids.size === 1 ? 'course' : 'courses'}`}
            {...placement.grip(first)}
          >
            <IconGripVertical aria-hidden size={21} />
          </button>
        )}
        <strong aria-live='polite' aria-atomic='true'>
          {ids.size} selected
          {dragging && (
            <span>
              {target
                ? `${getTermLabel(target.term)} · ${samePlace ? 'Same place' : before ? `Before ${catalog[before.courseId].code}` : 'At end'}`
                : 'Drag to a semester'}
            </span>
          )}
        </strong>
        <button type='button' onClick={placement.exit}>
          {ids.size ? 'Clear' : 'Cancel'}
        </button>
        <button
          type='button'
          aria-haspopup='dialog'
          className={styles.primary}
          disabled={!first}
          onClick={(event) => placement.setChoosing(event.currentTarget)}
        >
          Place
        </button>
        {notice && <span aria-live='polite'>{notice}</span>}
      </div>
      {placement.choosing && first && <ChooseSpot {...props} first={first} />}
    </>
  );
}
