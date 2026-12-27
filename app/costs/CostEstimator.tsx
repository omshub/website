'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { NativeSelect, TextInput } from '@mantine/core';
import { IconCalendar } from '@tabler/icons-react';
import tools from '@/components/StudentTools.module.css';
import type { TuitionHistory, TuitionSchedule } from '@/lib/studentResources';
import CostHistory from './CostHistory';
import { getTermLabel } from '../schedule/_lib/semesters';
import {
  Deadline,
  money,
  programs,
  residencies,
  studentPath,
  type Query,
} from './format';
import { estimateCost, type Program, type Residency } from './pricing';
import styles from './costs.module.css';

function EstimateControls({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);

  return (
    <fieldset className={styles.estimator} disabled={!ready}>
      {!ready && (
        <p>Enable JavaScript to customize estimates and compare terms.</p>
      )}
      {children}
    </fieldset>
  );
}

export default function CostEstimator({
  terms,
  scheduleAsOf,
  history,
  initialTerm,
  lang,
}: {
  terms: TuitionSchedule['terms'];
  scheduleAsOf?: TuitionSchedule['asOf'];
  history: TuitionHistory | undefined;
  initialTerm: string | undefined;
  lang?: Query['lang'];
}) {
  const [selected, setSelected] = useState(initialTerm);
  const [program, setProgram] = useState<Program>('cs');
  const [residency, setResidency] = useState<Residency>('inState');
  const [hours, setHours] = useState('3');
  const term = terms.find((entry) => entry.term === selected);
  const archiveOnly = terms.length === 0;
  const options = archiveOnly
    ? (history?.entries.filter((entry) => entry.program === program) ?? [])
    : terms;
  const activeTerm = archiveOnly
    ? (options.find((entry) => entry.term === selected) ?? options[0])?.term
    : term?.term;
  const credits = /^\d+$/.test(hours) ? Number(hours) : NaN;
  const rate = term?.rates[program][residency] ?? null;
  const estimate = term && estimateCost(rate, term.fee, credits);
  const extra = term && estimate && estimateCost(rate, term.fee, credits + 3);
  const validCredits = term ? !!estimate : Number.isSafeInteger(credits);

  function changeTerm(value: string) {
    if (!archiveOnly) {
      const url = new URL(window.location.href);
      url.searchParams.set('term', value);
      window.history.replaceState(null, '', url);
    }
    setSelected(value);
  }

  return (
    <EstimateControls>
      <section
        className={styles.calculator}
        aria-label={archiveOnly ? 'Historical costs' : 'Cost estimator'}
      >
        <div className={styles.controls}>
          <NativeSelect
            size='md'
            label={archiveOnly ? 'Historical term' : 'Term'}
            value={activeTerm ?? ''}
            disabled={!options.length}
            onChange={(event) => changeTerm(event.currentTarget.value)}
          >
            {!activeTerm && (
              <option value='' disabled>
                {archiveOnly ? 'No records' : 'Choose a term'}
              </option>
            )}
            {options.map(({ term }) => (
              <option key={term} value={term}>
                {getTermLabel(term)}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect
            size='md'
            label='Program'
            data={programs}
            value={program}
            onChange={(event) =>
              setProgram(programs[event.currentTarget.selectedIndex].value)
            }
          />
          <NativeSelect
            size='md'
            label='Residency'
            data={residencies}
            value={residency}
            onChange={(event) =>
              setResidency(residencies[event.currentTarget.selectedIndex].value)
            }
          />
          <TextInput
            size='md'
            label='Credit hours'
            type='number'
            inputMode='numeric'
            step={1}
            min={0}
            value={hours}
            onChange={(event) => setHours(event.currentTarget.value)}
            error={
              !validCredits
                ? 'Enter whole credit hours, zero or more.'
                : undefined
            }
          />
        </div>
        {!archiveOnly && (
          <div className={styles.receipt} role='status' aria-atomic='true'>
            {!term ? (
              <p>
                {selected === undefined
                  ? 'No upcoming payment schedule is available.'
                  : 'Rates are unavailable for the requested term.'}{' '}
                Choose a listed term to see its costs.
              </p>
            ) : (
              <>
                <div className={styles.statement}>
                  <div>
                    <h2 className={tools.kicker}>
                      {getTermLabel(term.term)} estimate
                    </h2>
                    {estimate?.total != null && (
                      <dl className={styles.total}>
                        <dt>Estimated total</dt>
                        <dd>{money(estimate.total)}</dd>
                      </dl>
                    )}
                  </div>
                  {estimate?.total != null && rate !== null && (
                    <dl className={styles.math}>
                      <div>
                        <dt>
                          Tuition{' '}
                          <span>
                            {credits} × {money(rate)}
                          </span>
                        </dt>
                        <dd>{money(estimate.tuition)}</dd>
                      </div>
                      <div>
                        <dt>Mandatory term fee</dt>
                        <dd>{money(estimate.fee)}</dd>
                      </div>
                    </dl>
                  )}
                  <p className={styles.deadline}>
                    <IconCalendar aria-hidden='true' size={22} />
                    Final payment deadline
                    <strong>
                      <Deadline deadline={term.paymentDeadline} />
                    </strong>
                  </p>
                </div>
                {estimate?.total != null && (
                  <div className={styles.threshold}>
                    <p>
                      {term.fee.atOrAbove > term.fee.below ? (
                        <>
                          At {term.fee.threshold} credits, the fee rises by{' '}
                          <strong>
                            {money(term.fee.atOrAbove - term.fee.below)}
                          </strong>{' '}
                          from {money(term.fee.below)} to{' '}
                          {money(term.fee.atOrAbove)}.
                        </>
                      ) : (
                        <>
                          The fee is flat at {money(term.fee.below)} per
                          enrolled term.
                        </>
                      )}{' '}
                      Zero credits cost $0.
                    </p>
                    {extra?.total != null && (
                      <p>
                        Adding a 3-credit course costs{' '}
                        <strong>
                          {money(extra.total - estimate.total)} more.
                        </strong>
                      </p>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </section>
      {validCredits && (
        <CostHistory
          terms={terms}
          scheduleAsOf={scheduleAsOf}
          history={history}
          program={program}
          residency={residency}
          credits={credits}
          selected={activeTerm}
        />
      )}
      <div className={styles.links}>
        <p>Estimates are not your account balance or official policy.</p>
        <a href='/planner' rel='noreferrer'>
          Plan a course load
        </a>
        {!archiveOnly && (
          <Link href={studentPath('/documents', { term: selected, lang })}>
            Student documents
          </Link>
        )}
      </div>
    </EstimateControls>
  );
}
