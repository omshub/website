import { Paper } from '@mantine/core';
import type { TuitionSchedule } from '@/lib/studentResources';
import { studentTools as tools } from '@/components/studentTools';
import { money, residencies } from '../costs/format';
import { PlanLabel, PlanSelect } from './PlannerControls';
import { estimateCost, type Residency } from '../costs/pricing';
import { getTermLabel } from '../schedule/_lib/semesters';
import type { Plan, PlanItem } from './_lib';
import { catalog } from './storage';

export type Semester = {
  term: string;
  items: PlanItem[];
  credits: number;
  total: number | null;
};

export type Estimate = {
  semesters: Semester[];
  tuition: number;
  fees: number;
  priced: number;
};

export function pricePlan(
  plan: Plan,
  schedule: TuitionSchedule | null,
  residency?: Residency,
): Estimate {
  const groups = new Map<string, Semester>();
  for (const item of plan.items) {
    let semester = groups.get(item.term);
    if (!semester) {
      semester = { term: item.term, items: [], credits: 0, total: null };
      groups.set(item.term, semester);
    }
    semester.items.push(item);
    semester.credits += catalog[item.courseId].credits;
  }

  const semesters = Array.from(groups.values()).sort((a, b) =>
    a.term.localeCompare(b.term),
  );
  const estimate = { semesters, tuition: 0, fees: 0, priced: 0 };
  if (!residency || !schedule || !semesters.length) return estimate;

  for (const { term, rates, fee } of schedule.terms) {
    const semester = groups.get(term);
    if (!semester) continue;
    const cost = estimateCost(
      rates[plan.program][residency],
      fee,
      semester.credits,
    );
    if (cost?.total == null || cost.fee == null) continue;
    semester.total = cost.total;
    estimate.priced++;
    estimate.tuition += cost.tuition;
    estimate.fees += cost.fee;
  }
  return estimate;
}

export default function PlanCost({
  estimate,
  available,
  residency,
  setResidency,
}: {
  estimate: Estimate;
  available: boolean;
  residency?: Residency;
  setResidency: (value?: Residency) => void;
}) {
  const { semesters, tuition, fees, priced } = estimate;
  const count = semesters.length;
  const partial = priced < count;
  return (
    <Paper
      component='section'
      aria-labelledby='plan-cost'
      withBorder
      p='md'
      className='break-inside-avoid'
    >
      <h2 id='plan-cost' className={tools.sectionTitle} tabIndex={-1}>
        Current plan cost
      </h2>
      {available && (
        <PlanLabel className='mt-3 print:hidden'>
          Residency for estimates
          <PlanSelect
            name='residency'
            autoComplete='off'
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
          </PlanSelect>
        </PlanLabel>
      )}
      <div
        aria-live='polite'
        aria-atomic='true'
        className='mt-2 text-sm/normal text-st-muted [&_p]:m-0'
      >
        {!available ? (
          <p>Tuition estimates are unavailable. You can still plan courses.</p>
        ) : !count ? (
          <p>Add a course to estimate tuition and mandatory fees.</p>
        ) : !residency ? (
          <p>Choose your residency to estimate tuition and mandatory fees.</p>
        ) : (
          <>
            {priced > 0 && Number.isSafeInteger(tuition + fees) ? (
              <dl className='m-0 grid gap-1 py-3 tabular-nums *:flex *:flex-wrap *:items-baseline *:justify-between *:gap-1'>
                <div>
                  <dt>Tuition</dt>
                  <dd className='m-0 text-lg/normal font-semibold text-st-ink max-[32rem]:text-base'>
                    {money(tuition)}
                  </dd>
                </div>
                <div>
                  <dt>Mandatory fees</dt>
                  <dd className='m-0 text-lg/normal font-semibold text-st-ink max-[32rem]:text-base'>
                    {money(fees)}
                  </dd>
                </div>
                <div className='text-right font-[650] text-st-brand max-[32rem]:mt-1 max-[32rem]:border-0 max-[32rem]:border-t max-[32rem]:border-solid max-[32rem]:border-st-line max-[32rem]:pt-2'>
                  <dt>{partial ? 'Partial subtotal' : 'Estimated total'}</dt>
                  <dd className='m-0 text-[1.375rem] leading-tight font-semibold max-[32rem]:text-[1.125rem]'>
                    {money(tuition + fees)}
                  </dd>
                </div>
              </dl>
            ) : (
              <p>No plan total available.</p>
            )}
            <p>
              <strong>
                {priced} of {count} {count === 1 ? 'semester' : 'semesters'}{' '}
                priced.
              </strong>{' '}
              {partial && (
                <>
                  Rates unavailable for{' '}
                  {semesters
                    .filter(({ total }) => total === null)
                    .map(({ term }) => getTermLabel(term))
                    .join(', ')}
                  .
                </>
              )}
            </p>
            {priced > 0 && (
              <p>
                Includes completed courses and one fee per priced semester. Not
                a balance due. Unplaced coursework isn’t priced.
              </p>
            )}
          </>
        )}
      </div>
    </Paper>
  );
}
