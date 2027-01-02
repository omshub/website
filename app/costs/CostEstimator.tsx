'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { NativeSelect, TextInput } from '@mantine/core';
import { IconCalendar } from '@tabler/icons-react';
import { studentTools as tools } from '@/components/studentTools';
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

const controlClasses = {
  root: 'min-w-0',
  label: 'mb-1 text-sm font-semibold text-st-ink',
  input:
    'min-h-11 rounded-md border-st-edge bg-st-surface pl-3 text-st-ink hover:border-st-focus focus:border-st-focus max-[36.01rem]:pl-2 [&:is(select)]:cursor-pointer',
};

function EstimateControls({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);

  return (
    <fieldset
      className='group/estimator contents disabled:[&_:is(input,select,button)]:pointer-events-none disabled:[&_:is(input,select,button)]:text-st-ink disabled:[&_:is(input,select,button)]:opacity-100 disabled:[&_:is(input,select,button)]:[-webkit-text-fill-color:currentColor]'
      disabled={!ready}
    >
      {!ready && (
        <p>Enable JavaScript to customize estimates and compare terms.</p>
      )}
      {children}
    </fieldset>
  );
}

const paymentMethods = [
  { method: 'WebCheck', basisPoints: 0 },
  { method: 'Domestic card', basisPoints: 300 },
  { method: 'International card', basisPoints: 425 },
];

function PaymentComparison({ amount }: { amount: number }) {
  if (
    paymentMethods.some(
      ({ basisPoints }) => !Number.isSafeInteger(amount * basisPoints),
    )
  ) {
    return (
      <p className='m-0 border-0 border-t border-solid border-st-line p-4 text-sm text-st-muted wrap-anywhere min-[48.01rem]:px-6'>
        Amount too large to compare payments.
      </p>
    );
  }

  return (
    <div className='grid grid-cols-1 gap-3 border-0 border-t border-solid border-st-line p-4 text-sm wrap-anywhere min-[48.01rem]:px-6 min-[60.01rem]:grid-cols-2 min-[60.01rem]:gap-8'>
      <table className='w-full border-collapse self-start text-right [&_th]:font-normal [&_th:first-child]:text-left [&_tr>*]:py-1.5 [&_tr>*+*]:pl-2'>
        <caption className='pb-1 text-left text-base font-semibold'>
          Full payment at current rates
        </caption>
        <thead className='text-st-muted'>
          <tr>
            <th scope='col'>Method</th>
            <th scope='col'>Service fee</th>
            <th scope='col'>Est. total</th>
          </tr>
        </thead>
        <tbody>
          {paymentMethods.map(({ method, basisPoints }) => {
            const fee = Math.round((amount * basisPoints) / 10_000);
            return (
              <tr
                key={method}
                className='border-0 border-t border-solid border-st-line'
              >
                <th scope='row'>
                  {method}{' '}
                  {basisPoints > 0 && (
                    <span className='text-st-muted'>
                      {(basisPoints / 100).toFixed(2)}%
                    </span>
                  )}
                </th>
                <td className='min-w-[min(9ch,23vw)]'>{money(fee)}</td>
                <td className='min-w-[min(11ch,28vw)] font-semibold'>
                  {money(amount + fee)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className='text-st-muted [&_p]:m-0 [&_p+p]:mt-2'>
        <p>
          WebCheck requires an eligible US checking or savings account. Card
          fees depend on the transaction, not residency. Totals are before
          currency conversion.
        </p>
        <p>
          International transfer quotes and delivery times vary by origin and
          method. Check the Bursar’s international marketplace for quotes and
          allow time for posting.
        </p>
        <p>
          Georgia Tech Office of the Bursar, Payment Options and International
          Payments. Checked <time dateTime='2026-12-29'>December 29, 2026</time>
          .
        </p>
      </div>
    </div>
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
        className='mt-4 mb-6 flex flex-col rounded-lg border border-t-3 border-solid border-st-line border-t-st-brand bg-st-surface min-[36.01rem]:mt-6 min-[36.01rem]:mb-8 min-[36.01rem]:block print:break-inside-avoid'
        aria-label={archiveOnly ? 'Historical costs' : 'Cost estimator'}
      >
        <div
          className={`grid grid-cols-1 items-start gap-2 bg-st-subtle p-3 min-[23.01rem]:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] min-[36.01rem]:gap-3 min-[36.01rem]:rounded-t-md min-[36.01rem]:p-4 min-[48.01rem]:grid-cols-[1.1fr_1fr_1.15fr_.65fr] min-[48.01rem]:gap-4 min-[48.01rem]:px-6 ${estimate?.total == null ? 'max-[36.01rem]:rounded-b-md' : ''}`}
        >
          <NativeSelect
            size='md'
            classNames={controlClasses}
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
            classNames={controlClasses}
            label='Program'
            data={programs}
            value={program}
            onChange={(event) =>
              setProgram(programs[event.currentTarget.selectedIndex].value)
            }
          />
          <NativeSelect
            size='md'
            classNames={controlClasses}
            label='Residency'
            data={residencies}
            value={residency}
            onChange={(event) =>
              setResidency(residencies[event.currentTarget.selectedIndex].value)
            }
          />
          <TextInput
            size='md'
            classNames={controlClasses}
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
          <div
            className='text-sm wrap-anywhere max-[36.01rem]:order-first [&_p]:m-0'
            role='status'
            aria-atomic='true'
          >
            {!term ? (
              <p className='px-6 py-4'>
                {selected === undefined
                  ? 'No upcoming payment schedule is available.'
                  : 'Rates are unavailable for the requested term.'}{' '}
                Choose a listed term to see its costs.
              </p>
            ) : (
              <>
                <div className='grid grid-cols-1 items-center gap-3 p-4 min-[36.01rem]:grid-cols-[.85fr_1.15fr] min-[36.01rem]:gap-4 min-[36.01rem]:py-5 min-[48.01rem]:px-6 min-[60.01rem]:grid-cols-[.9fr_1.35fr_1fr] min-[60.01rem]:gap-8'>
                  <div>
                    <h2 className={tools.kicker}>
                      {getTermLabel(term.term)} estimate
                    </h2>
                    {estimate?.total != null && (
                      <dl className='m-0'>
                        <dt className='sr-only'>Estimated total</dt>
                        <dd className='m-0 text-[clamp(2.25rem,4vw,3.25rem)] leading-[1.15] font-semibold tracking-[-.045em] text-st-brand'>
                          {money(estimate.total)}
                        </dd>
                      </dl>
                    )}
                  </div>
                  {estimate?.total != null && rate !== null && (
                    <dl className='m-0 grid gap-2 min-[36.01rem]:text-base'>
                      <div className='flex flex-wrap justify-between gap-x-2 gap-y-1'>
                        <dt>
                          Tuition{' '}
                          <span className='ml-2 text-sm text-st-muted'>
                            {credits} × {money(rate)}
                          </span>
                        </dt>
                        <dd className='m-0 ml-auto font-semibold'>
                          {money(estimate.tuition)}
                        </dd>
                      </div>
                      <div className='flex flex-wrap justify-between gap-x-2 gap-y-1 border-0 border-t border-solid border-st-line pt-2'>
                        <dt>Mandatory term fee</dt>
                        <dd className='m-0 ml-auto font-semibold'>
                          {money(estimate.fee)}
                        </dd>
                      </div>
                    </dl>
                  )}
                  <p className='col-span-full grid grid-cols-[auto_1fr] flex-wrap items-center gap-x-3 gap-y-1 border-0 border-t border-solid border-st-line pt-3 text-st-muted min-[36.01rem]:flex min-[36.01rem]:border-t-0 min-[36.01rem]:pt-0 min-[60.01rem]:col-auto min-[60.01rem]:grid min-[60.01rem]:border-l min-[60.01rem]:py-2 min-[60.01rem]:pl-6'>
                    <IconCalendar
                      aria-hidden='true'
                      size={22}
                      className='row-span-2 self-start text-st-brand'
                    />
                    Final payment deadline
                    <strong className='text-base font-semibold text-balance text-st-ink'>
                      <Deadline deadline={term.paymentDeadline} />
                    </strong>
                  </p>
                </div>
                {estimate?.total != null && (
                  <div className='grid gap-1 border-0 border-t border-solid border-st-line px-4 py-3 text-st-muted min-[48.01rem]:px-6 min-[60.01rem]:grid-cols-[1fr_auto] min-[60.01rem]:gap-4 [&_strong]:text-st-ink'>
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
        {estimate?.total != null && (
          <PaymentComparison amount={estimate.total} />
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
      <div className='mt-2 mb-8 flex flex-wrap items-center gap-x-4 gap-y-2 border-0 border-b border-solid border-st-line pb-2 text-sm text-st-muted min-[36.01rem]:gap-x-6 [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center print:[&_a]:hidden'>
        <p className='m-0 mr-auto'>
          Estimates are not your account balance or official policy.
        </p>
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
