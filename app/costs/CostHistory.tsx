import { useId, useState } from 'react';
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
  history: TuitionHistory | undefined;
  program: Program;
  residency: Residency;
  credits: number;
  selected: string | undefined;
}

interface Row {
  term: string;
  label: string;
  source: string | undefined;
  rate: number | null;
  tuition: number | undefined;
  fee: number | null | undefined;
  total: number | null | undefined;
}

function historyRows({
  terms,
  history,
  program,
  residency,
  credits,
}: HistoryProps): Row[] {
  const charges = new Map<
    string,
    {
      rate: number | null;
      fee: TuitionTerm['fee'] | null;
      source: string;
    }
  >();
  for (const entry of history?.entries ?? []) {
    if (entry.program !== program) continue;
    charges.set(entry.term, {
      rate: typeof entry.rate === 'number' ? entry.rate : entry.rate[residency],
      fee: entry.fee,
      source: entry.source,
    });
  }
  for (const { term, rates, fee } of terms) {
    charges.set(term, {
      rate: rates[program][residency],
      fee,
      source: 'Georgia Tech Bursar’s Office',
    });
  }

  const codes = Array.from(charges.keys()).sort();
  const first = codes[0];
  const last = codes.at(-1);
  if (!last) return [];

  const rows = [];
  const startYear = Number(first.slice(0, 4));
  for (let year = Number(last.slice(0, 4)); year >= startYear; year--) {
    for (const season of ['fa', 'sm', 'sp'] as const) {
      const term = getTermCode(year, season);
      if (term < first || term > last) continue;
      const charge = charges.get(term);
      const rate = charge?.rate ?? null;
      const cost = estimateCost(rate, charge?.fee ?? null, credits);
      rows.push({
        term,
        label: getTermLabel(term),
        source: charge?.source,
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

function Comparison({
  rows,
  selected,
  perCredit,
}: {
  rows: Row[];
  selected: string | undefined;
  perCredit: boolean;
}) {
  const group = useId();
  const [comparison, setComparison] = useState<string>();
  const value = (row: Row) => (perCredit ? row.rate : row.total);
  const anchor = rows.find((row) => row.term === selected);
  const others = rows.filter((row) => row !== anchor && value(row) != null);
  const priorYear = anchor && String(Number(anchor.term) - 100);
  const other =
    others.find((row) => row.term === comparison) ??
    others.find((row) => row.term === priorYear) ??
    others.find((row) => row.term < (selected ?? '')) ??
    others[0];
  const current = anchor && value(anchor);
  const previous = other && value(other);
  const delta = current != null && previous != null ? current - previous : null;
  const max = Math.max(...rows.map((row) => value(row) ?? 0));

  return (
    <>
      {anchor && other && delta !== null && (
        <div
          className={styles.comparison}
          aria-live='polite'
          aria-atomic='true'
        >
          <strong>
            {anchor.label}{' '}
            {delta === 0
              ? 'costs the same'
              : `costs ${money(Math.abs(delta))} ${delta > 0 ? 'more' : 'less'}`}
            {perCredit ? ' per credit' : ''} {delta === 0 ? 'as' : 'than'}{' '}
            {other.label}.
          </strong>
          {!perCredit &&
            [anchor, other].map((row) => (
              <div key={row.term}>
                {row.label}: {price(row.tuition)} tuition + {price(row.fee)}{' '}
                fees = {price(row.total)}
              </div>
            ))}
        </div>
      )}
      <div className={styles.legend}>
        <span>
          <i className={styles.tuition} />
          {perCredit ? 'Tuition per credit' : 'Tuition'}
        </span>
        {!perCredit && (
          <span>
            <i className={styles.fee} />
            Mandatory fee
          </span>
        )}
        {delta !== null && <span>Choose a term to compare.</span>}
      </div>
      <div
        className={styles.timeline}
        role='group'
        aria-label='Term comparison'
        tabIndex={0}
      >
        {max > 0 && (
          <div className={styles.axis} aria-hidden='true'>
            <span>$0</span>
            <span>{money(max)}</span>
          </div>
        )}
        {rows.map((row) => {
          const amount = value(row);
          const comparable = delta !== null && row !== anchor && amount != null;
          const tuition = perCredit ? row.rate : row.tuition;
          const Tag = comparable ? 'label' : 'div';
          return (
            <Tag
              className={styles.row}
              key={row.term}
              aria-current={row === anchor ? 'true' : undefined}
            >
              <span className={styles.term}>
                {comparable && (
                  <input
                    type='radio'
                    name={group}
                    checked={row === other}
                    onChange={() => setComparison(row.term)}
                  />
                )}
                {row.label}
              </span>
              {amount != null && max > 0 && tuition != null ? (
                <span className={styles.track} aria-hidden='true'>
                  <span
                    className={styles.tuition}
                    style={{ width: `${(tuition / max) * 100}%` }}
                  />
                  {!perCredit && row.fee != null && (
                    <span
                      className={styles.fee}
                      style={{ width: `${(row.fee / max) * 100}%` }}
                    />
                  )}
                </span>
              ) : null}
              <span className={amount == null ? styles.gap : styles.amount}>
                {amount != null ? money(amount) : missingValue(row)}
              </span>
            </Tag>
          );
        })}
      </div>
    </>
  );
}

function missingValue(row: Row) {
  if (!row.source) return 'No record';
  if (row.rate === null) return 'Rate unknown';
  if (row.tuition === undefined) return 'Total unavailable';
  return `${money(row.tuition)} tuition, fee unknown`;
}

export default function CostHistory(props: HistoryProps) {
  const [perCredit, setPerCredit] = useState(false);
  const { program, residency, credits, selected, history } = props;
  const rows = historyRows(props);
  const selection = `${programs.find((item) => item.value === program)?.label}, ${residencies.find((item) => item.value === residency)?.label.toLowerCase()}, ${credits} ${credits === 1 ? 'credit' : 'credits'}`;
  return (
    <section aria-label='Cost history' className={styles.history}>
      <div className={styles.heading}>
        <h2>Cost history</h2>
        <div className={styles.mode} role='group' aria-label='Chart view'>
          <button
            type='button'
            aria-pressed={!perCredit}
            onClick={() => setPerCredit(false)}
          >
            Term total
          </button>
          <button
            type='button'
            aria-pressed={perCredit}
            onClick={() => setPerCredit(true)}
          >
            Tuition per credit
          </button>
        </div>
      </div>
      <p>
        {selection}.{' '}
        {rows.length > 1 && `${rows.at(-1)?.label} to ${rows[0].label}. `}
        {!history && 'Earlier records are unavailable.'}
      </p>
      {rows.length ? (
        <>
          <Comparison
            key={selected}
            rows={rows}
            selected={selected}
            perCredit={perCredit}
          />
          <details>
            <summary>Amounts and sources by term</summary>
            {history && (
              <p>
                Historical rates as of{' '}
                <time dateTime={history.asOf}>
                  {calendarDate(history.asOf)}
                </time>
                .
              </p>
            )}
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
                    <th scope='col'>Source</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(
                    ({ term, label, rate, tuition, fee, total, source }) => (
                      <tr
                        key={term}
                        aria-current={term === selected ? 'true' : undefined}
                      >
                        <th scope='row'>{label}</th>
                        <td>{price(rate)}</td>
                        <td>{price(tuition)}</td>
                        <td>{price(fee)}</td>
                        <td>{price(total)}</td>
                        <td>{source ?? 'No record'}</td>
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
