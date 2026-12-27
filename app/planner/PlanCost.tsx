import type { TuitionSchedule } from '@/lib/studentResources';
import tools from '@/components/StudentTools.module.css';
import { money, residencies } from '../costs/format';
import { estimateCost, type Residency } from '../costs/pricing';
import { getTermLabel } from '../schedule/_lib/semesters';
import type { Plan, PlanItem } from './_lib';
import { catalog } from './storage';
import styles from './planner.module.css';

export type Semester = {
  term: string;
  items: PlanItem[];
  credits: number;
  total: number | null;
};

type Estimate = {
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
  setResidency: (residency?: Residency) => void;
}) {
  const { semesters, tuition, fees, priced } = estimate;
  const count = semesters.length;
  const partial = priced < count;
  return (
    <section aria-labelledby='plan-cost' className={styles.cost}>
      <div className={styles.costHeading}>
        <h3 id='plan-cost' className={tools.kicker}>
          Plan cost
        </h3>
        {available && (
          <label className={styles.residency}>
            Residency for estimates
            <select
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
            </select>
          </label>
        )}
      </div>
      <div aria-live='polite' aria-atomic='true' className={styles.costResult}>
        {!available ? (
          <p>Tuition estimates are unavailable. You can still plan courses.</p>
        ) : !count ? (
          <p>Add a course to estimate tuition and mandatory fees.</p>
        ) : !residency ? (
          <p>Choose your residency to estimate tuition and mandatory fees.</p>
        ) : (
          <>
            {priced > 0 && Number.isSafeInteger(tuition + fees) ? (
              <dl>
                <div>
                  <dt>Tuition</dt>
                  <dd>{money(tuition)}</dd>
                </div>
                <div>
                  <dt>Mandatory fees</dt>
                  <dd>{money(fees)}</dd>
                </div>
                <div>
                  <dt>{partial ? 'Partial subtotal' : 'Estimated total'}</dt>
                  <dd>{money(tuition + fees)}</dd>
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
                a balance due.
              </p>
            )}
          </>
        )}
      </div>
    </section>
  );
}
