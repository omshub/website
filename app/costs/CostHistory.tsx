import { useState } from 'react';
import { Button, Paper } from '@mantine/core';
import CostTimeline from './CostTimeline';
import { studentTools as tools } from '@/components/studentTools';
import { tableHeadClass } from '../_components/CourseTableCells';
import type { TuitionHistory, TuitionSchedule } from '@/lib/studentResources';
import { getTermCode, getTermLabel } from '../schedule/_lib/semesters';
import { calendarDate, money, programs, residencies } from './format';
import {
  estimateCost,
  type Program,
  type Residency,
  type TuitionTerm,
} from './pricing';

const views = [
  { id: 'trend', label: 'Trend' },
  { id: 'breakdown', label: 'Breakdown' },
  { id: 'rate', label: 'Per credit' },
] as const;

interface HistoryProps {
  terms: TuitionSchedule['terms'];
  scheduleAsOf?: TuitionSchedule['asOf'];
  history: TuitionHistory | undefined;
  program: Program;
  residency: Residency;
  credits: number;
  selected: string | undefined;
}

export interface HistoryRow {
  term: string;
  label: string;
  source: string | undefined;
  asOf: string | undefined;
  rate: number | null;
  tuition: number | undefined;
  fee: number | null | undefined;
  total: number | null | undefined;
}

function historyRows({
  terms,
  scheduleAsOf,
  history,
  program,
  residency,
  credits,
}: HistoryProps): HistoryRow[] {
  const charges = new Map<
    string,
    {
      rate: number | null;
      fee: TuitionTerm['fee'] | null;
      source: string;
      asOf: string | undefined;
    }
  >();
  for (const entry of history?.entries ?? []) {
    if (entry.program !== program) continue;
    charges.set(entry.term, {
      rate: typeof entry.rate === 'number' ? entry.rate : entry.rate[residency],
      fee: entry.fee,
      source: entry.source,
      asOf: history?.asOf,
    });
  }
  for (const { term, rates, fee } of terms) {
    charges.set(term, {
      rate: rates[program][residency],
      fee,
      source: 'Georgia Tech Bursar’s Office',
      asOf: scheduleAsOf,
    });
  }

  const codes = Array.from(charges.keys()).sort();
  const first = codes[0];
  const last = codes.at(-1);
  if (!last) return [];

  const rows = [];
  const endYear = Number(last.slice(0, 4));
  for (let year = Number(first.slice(0, 4)); year <= endYear; year++) {
    for (const season of ['sp', 'sm', 'fa'] as const) {
      const term = getTermCode(year, season);
      if (term < first || term > last) continue;
      const charge = charges.get(term);
      const rate = charge?.rate ?? null;
      const cost = estimateCost(rate, charge?.fee ?? null, credits);
      rows.push({
        term,
        label: getTermLabel(term),
        source: charge?.source,
        asOf: charge?.asOf,
        rate,
        tuition: cost?.tuition,
        fee: cost?.fee,
        total: cost?.total,
      });
    }
  }
  return rows;
}

function price(cents: number | null | undefined) {
  return cents == null ? 'Unknown' : money(cents);
}

export default function CostHistory(props: HistoryProps) {
  const [view, setView] = useState<(typeof views)[number]['id']>('trend');
  const { program, residency, credits, selected, history } = props;
  const rows = historyRows(props);
  const selection = `${programs.find((item) => item.value === program)?.label}, ${residencies.find((item) => item.value === residency)?.label.toLowerCase()}, ${credits} ${credits === 1 ? 'credit' : 'credits'}`;
  return (
    <Paper
      component='section'
      aria-label='Cost history'
      withBorder
      radius='lg'
      className='min-w-0 p-4 text-sm wrap-anywhere sm:p-6'
    >
      <div className='mb-4 flex flex-wrap items-center justify-between gap-4'>
        <div>
          <h2 className={tools.sectionTitle}>Cost history</h2>
          <p className='m-0 mt-1 text-st-muted'>
            {selection}.{' '}
            {rows.length > 1 && `${rows[0].label} to ${rows.at(-1)?.label}. `}
            {!history && 'Earlier records are unavailable.'}
          </p>
        </div>
        <div
          className='flex w-full flex-wrap items-center gap-2 group-disabled/estimator:hidden min-[44.01rem]:w-auto'
          role='group'
          aria-label='Chart view'
        >
          {views.map(({ id, label }) => (
            <Button
              key={id}
              variant={view === id ? 'filled' : 'default'}
              className='min-h-11 flex-auto touch-manipulation px-1.5 sm:px-3 print:aria-[pressed=false]:hidden'
              type='button'
              aria-pressed={view === id}
              aria-label={id === 'rate' ? 'Tuition per credit' : undefined}
              onClick={() => setView(id)}
            >
              {label}
            </Button>
          ))}
        </div>
      </div>
      {rows.length ? (
        <>
          <CostTimeline
            key={selected}
            rows={rows}
            selected={selected}
            view={view}
          />
          <details className='mt-4 border-0 border-t border-solid border-st-line print:[&::details-content]:block print:[&::details-content]:[content-visibility:visible]'>
            <summary className='cursor-pointer pt-4 pb-2 font-semibold text-st-link hover:underline'>
              Amounts and sources by term
            </summary>
            <p className='m-0 mb-2 text-st-muted'>
              Amounts use the same credit load, not payments made. Dates refer
              to the rate snapshots.
            </p>
            <div
              className='overflow-x-auto print:overflow-visible'
              role='region'
              aria-label='Cost history table'
              tabIndex={0}
            >
              <table className='w-full border-collapse text-right wrap-normal print:text-xs [&_th]:font-semibold [&_th:first-child]:text-left [&_tr]:border-0 [&_tr]:border-b [&_tr]:border-solid [&_tr]:border-st-line print:[&_tr]:break-inside-avoid [&_tr>*]:px-3 [&_tr>*]:py-2.5 print:[&_tr>*]:p-1 [&_tr>:last-child]:text-left'>
                <caption className='pb-2 text-left text-base font-semibold'>
                  {selection}
                </caption>
                <thead
                  className={`${tableHeadClass} text-white print:bg-white print:text-black`}
                >
                  <tr>
                    <th scope='col'>Term</th>
                    <th scope='col'>Per credit</th>
                    <th scope='col'>Tuition</th>
                    <th scope='col'>Fee</th>
                    <th scope='col'>Total</th>
                    <th scope='col'>Source and date</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(
                    ({
                      term,
                      label,
                      rate,
                      tuition,
                      fee,
                      total,
                      source,
                      asOf,
                    }) => (
                      <tr
                        key={term}
                        className='aria-[current=true]:bg-st-subtle'
                        aria-current={term === selected ? 'true' : undefined}
                      >
                        <th scope='row'>{label}</th>
                        <td>{price(rate)}</td>
                        <td>{price(tuition)}</td>
                        <td>{price(fee)}</td>
                        <td>{price(total)}</td>
                        <td className='min-w-44 wrap-anywhere'>
                          {source ?? 'No record'}
                          {asOf && (
                            <time
                              className='block text-[.8125rem] text-st-muted'
                              dateTime={asOf}
                            >
                              {calendarDate(asOf)}
                            </time>
                          )}
                        </td>
                      </tr>
                    ),
                  )}
                </tbody>
              </table>
            </div>
          </details>
        </>
      ) : (
        <p className='m-0'>No historical rates for this program.</p>
      )}
    </Paper>
  );
}
