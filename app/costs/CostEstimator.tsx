'use client';

import { useState } from 'react';
import Link from 'next/link';
import { NativeSelect, TextInput } from '@mantine/core';
import type { TuitionSchedule } from '@/lib/studentResources';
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

export default function CostEstimator({
  terms,
  initialTerm,
  lang,
}: {
  terms: TuitionSchedule['terms'];
  initialTerm: string | undefined;
  lang?: Query['lang'];
}) {
  const [selected, setSelected] = useState(initialTerm);
  const [program, setProgram] = useState<Program>('cs');
  const [residency, setResidency] = useState<Residency>('inState');
  const [hours, setHours] = useState('3');
  const term = terms.find((entry) => entry.term === selected);
  const credits = /^\d+$/.test(hours) ? Number(hours) : NaN;
  const rate = term?.rates[program][residency] ?? null;
  const estimate = term && estimateCost(rate, term.fee, credits);
  const extra = term && estimate && estimateCost(rate, term.fee, credits + 3);

  function changeTerm(value: string) {
    const url = new URL(window.location.href);
    url.searchParams.set('term', value);
    window.history.replaceState(null, '', url);
    setSelected(value);
  }

  return (
    <>
      <section className={styles.calculator} aria-label='Cost estimator'>
        <div className={styles.controls}>
          <NativeSelect
            size='md'
            label='Term'
            value={term?.term ?? ''}
            onChange={(event) => changeTerm(event.currentTarget.value)}
          >
            {!term && (
              <option value='' disabled>
                Choose a term
              </option>
            )}
            {terms.map(({ term }) => (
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
              term && !estimate
                ? 'Enter whole credit hours, zero or more.'
                : undefined
            }
          />
        </div>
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
              <h2>{getTermLabel(term.term)} estimate</h2>
              {estimate?.total != null && rate !== null && (
                <>
                  <dl>
                    <div>
                      <dt>
                        Tuition ({credits} × {money(rate)})
                      </dt>
                      <dd>{money(estimate.tuition)}</dd>
                    </div>
                    <div>
                      <dt>Mandatory term fee</dt>
                      <dd>{money(estimate.fee)}</dd>
                    </div>
                    <div className={styles.total}>
                      <dt>Estimated total</dt>
                      <dd>{money(estimate.total)}</dd>
                    </div>
                  </dl>
                  {extra?.total != null && (
                    <p>
                      Adding a 3-credit course costs{' '}
                      {money(extra.total - estimate.total)} more.
                    </p>
                  )}
                </>
              )}
              <p>
                Final payment deadline:{' '}
                <Deadline deadline={term.paymentDeadline} />
              </p>
            </>
          )}
        </div>
      </section>
      {term && (
        <p>
          The mandatory fee applies once per term: {money(term.fee.below)} below{' '}
          {term.fee.threshold} credit hours or {money(term.fee.atOrAbove)} at{' '}
          {term.fee.threshold} or more. Zero credits cost $0.
        </p>
      )}
      <Link href={studentPath('/documents', { term: selected, lang })}>
        Student documents
      </Link>
    </>
  );
}
