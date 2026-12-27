import { useState } from 'react';
import CostTimeline from './CostTimeline';
import tools from '@/components/StudentTools.module.css';
import type { TuitionHistory, TuitionSchedule } from '@/lib/studentResources';
import { getTermCode, getTermLabel } from '../schedule/_lib/semesters';
import { calendarDate, money, programs, residencies } from './format';
import {
  estimateCost,
  type Program,
  type Residency,
  type TuitionTerm,
} from './pricing';
import styles from './costHistory.module.css';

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
  const [view, setView] = useState<'trend' | 'breakdown' | 'rate'>('trend');
  const { program, residency, credits, selected, history } = props;
  const rows = historyRows(props);
  const selection = `${programs.find((item) => item.value === program)?.label}, ${residencies.find((item) => item.value === residency)?.label.toLowerCase()}, ${credits} ${credits === 1 ? 'credit' : 'credits'}`;
  return (
    <section aria-label='Cost history' className={styles.history}>
      <div className={styles.heading}>
        <div>
          <h2 className={tools.sectionTitle}>Cost history</h2>
          <p>
            {selection}.{' '}
            {rows.length > 1 && `${rows[0].label} to ${rows.at(-1)?.label}. `}
            {!history && 'Earlier records are unavailable.'}
          </p>
        </div>
        <div className={styles.mode} role='group' aria-label='Chart view'>
          <button
            type='button'
            aria-pressed={view === 'trend'}
            onClick={() => setView('trend')}
          >
            Trend
          </button>
          <button
            type='button'
            aria-pressed={view === 'breakdown'}
            onClick={() => setView('breakdown')}
          >
            Breakdown
          </button>
          <button
            type='button'
            aria-pressed={view === 'rate'}
            onClick={() => setView('rate')}
            aria-label='Tuition per credit'
          >
            Per credit
          </button>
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
          <details>
            <summary>Amounts and sources by term</summary>
            <p>
              Amounts use the same credit load, not payments made. Dates refer
              to the rate snapshots.
            </p>
            <div
              className={styles.scroll}
              role='region'
              aria-label='Cost history table'
              tabIndex={0}
            >
              <table>
                <caption>{selection}</caption>
                <thead>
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
                        aria-current={term === selected ? 'true' : undefined}
                      >
                        <th scope='row'>{label}</th>
                        <td>{price(rate)}</td>
                        <td>{price(tuition)}</td>
                        <td>{price(fee)}</td>
                        <td>{price(total)}</td>
                        <td>
                          {source ?? 'No record'}
                          {asOf && (
                            <time dateTime={asOf}>{calendarDate(asOf)}</time>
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
        <p>No historical rates for this program.</p>
      )}
    </section>
  );
}
