import { useState, type KeyboardEvent } from 'react';
import { IconChevronRight } from '@tabler/icons-react';
import type { HistoryRow } from './CostHistory';
import { money } from './format';
import styles from './costHistory.module.css';

const dollars = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});
const compactDollars = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 2,
});

function dollarScale(amounts: (number | null | undefined)[], stacked: boolean) {
  const values = amounts.filter((v) => v != null);
  const high = Math.max(0, ...values);
  if (high === 0) return { floor: 0, range: 1, ticks: [0] };
  const low = stacked ? 0 : Math.min(...values);
  const target = Math.max(high - low, high * 0.1) / 4;
  const unit = 10 ** Math.floor(Math.log10(target));
  const step = Math.ceil(
    ([1, 2, 2.5, 5].find((n) => n * unit >= target) ?? 10) * unit,
  );
  const floor = Math.max(
    0,
    Math.floor(low / step) * step - (low === high ? step : 0),
  );
  const count = Math.ceil((high - floor) / step);
  return {
    floor,
    range: count * step,
    ticks: Array.from({ length: count + 1 }, (_, i) => floor + i * step),
  };
}

function description(row: HistoryRow) {
  if (!row.source) return 'No record';
  if (row.rate === null) return 'Rate unknown';
  if (row.tuition === undefined) return 'Total unavailable';
  if (row.total == null || row.fee == null)
    return `${money(row.tuition)} tuition, fee unknown`;
  return `${money(row.tuition)} tuition + ${money(row.fee)} fee = ${money(row.total)}`;
}

function moveFocus(
  event: KeyboardEvent<HTMLButtonElement>,
  index: number,
  count: number,
) {
  const targets: Record<string, number> = {
    ArrowLeft: index - 1,
    ArrowRight: index + 1,
    Home: 0,
    End: count - 1,
  };
  const target = targets[event.key];
  if (target === undefined) return;
  event.preventDefault();
  const button = event.currentTarget.parentElement?.children[target];
  if (button instanceof HTMLButtonElement) button.focus();
}

function signedMoney(cents: number) {
  return `${cents > 0 ? '+' : ''}${money(cents)}`;
}

function Comparison({
  anchor,
  other,
  options,
  onChange,
  perCredit,
}: {
  anchor: HistoryRow;
  other: HistoryRow;
  options: HistoryRow[];
  onChange: (term: string) => void;
  perCredit: boolean;
}) {
  const current = perCredit ? anchor.rate : anchor.total;
  const previous = perCredit ? other.rate : other.total;
  if (current == null || previous == null) return null;
  const delta = current - previous;
  const index = options.indexOf(other);
  return (
    <div className={styles.comparison}>
      <div className={styles.picker}>
        <label>
          Compare with
          <select
            value={other.term}
            onChange={(event) => onChange(event.currentTarget.value)}
          >
            {options.map(({ term, label }) => (
              <option key={term} value={term}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button
          type='button'
          aria-label='Earlier comparison term'
          disabled={index === 0}
          onClick={() => onChange(options[index - 1].term)}
        >
          <IconChevronRight aria-hidden='true' size={18} />
        </button>
        <button
          type='button'
          aria-label='Later comparison term'
          disabled={index === options.length - 1}
          onClick={() => onChange(options[index + 1].term)}
        >
          <IconChevronRight aria-hidden='true' size={18} />
        </button>
      </div>
      <div className={styles.summary} aria-live='polite' aria-atomic='true'>
        <div
          className={styles.change}
          aria-label='Change from comparison term'
          role='group'
        >
          <strong>{signedMoney(delta)}</strong>
          {previous > 0 && (
            <span>
              {delta > 0 ? '+' : ''}
              {((delta / previous) * 100).toFixed(1)}%
            </span>
          )}
          {perCredit && ' per credit'}
        </div>
        <div className={styles.selected}>
          Selected: {anchor.label} <strong>{money(current)}</strong>
        </div>
        <div className={styles.compared}>
          vs. {other.label} <strong>{money(previous)}</strong>
        </div>
        {!perCredit &&
          anchor.tuition != null &&
          other.tuition != null &&
          anchor.fee != null &&
          other.fee != null && (
            <div
              className={styles.contributions}
              role='group'
              aria-label='What changed'
            >
              <span>
                Tuition{' '}
                <strong>{signedMoney(anchor.tuition - other.tuition)}</strong>
              </span>
              <span>
                Fees <strong>{signedMoney(anchor.fee - other.fee)}</strong>
              </span>
            </div>
          )}
      </div>
    </div>
  );
}

function YearAxis({ rows }: { rows: HistoryRow[] }) {
  const years = new Map<string, number>();
  for (const row of rows) {
    const year = row.term.slice(0, 4);
    years.set(year, (years.get(year) ?? 0) + 1);
  }
  return (
    <div className={styles.years} aria-hidden='true'>
      {Array.from(years, ([year, count], index) => {
        const last = years.size - 1;
        const narrowStep = Math.ceil(last / 3);
        const wideStep = Math.ceil(last / 7);
        const endpoint = index === 0 || index === last;
        const narrow =
          endpoint || (index % narrowStep === 0 && last - index >= narrowStep);
        const wide =
          endpoint || (index % wideStep === 0 && last - index >= wideStep);
        return (
          <span key={year} style={{ flex: count }}>
            {(narrow || wide) && (
              <span
                className={
                  !narrow ? styles.wide : !wide ? styles.narrow : undefined
                }
              >
                {year}
              </span>
            )}
          </span>
        );
      })}
    </div>
  );
}

export default function CostTimeline({
  rows,
  selected,
  view,
}: {
  rows: HistoryRow[];
  selected: string | undefined;
  view: 'trend' | 'breakdown' | 'rate';
}) {
  const [comparison, setComparison] = useState<string>();
  const [hovered, setHovered] = useState<string>();
  const [focused, setFocused] = useState<string>();
  const perCredit = view === 'rate';
  const stacked = view === 'breakdown';
  const value = (row: HistoryRow) => (perCredit ? row.rate : row.total);
  const anchor = rows.find((row) => row.term === selected);
  const current = anchor && value(anchor);
  const options = rows.filter((row) => row !== anchor && value(row) != null);
  const other =
    anchor && current != null
      ? (options.find((row) => row.term === comparison) ??
        options.find((row) => Number(row.term) === Number(anchor.term) - 100) ??
        options.findLast((row) => row.term < anchor.term) ??
        options[0])
      : undefined;
  const active =
    rows.find((row) => row.term === focused) ?? anchor ?? rows[rows.length - 1];
  const preview =
    rows.find((row) => row.term === hovered) ??
    (focused ? active : (other ?? active));
  const amounts = rows.map(value);
  const { floor, range, ticks } = dollarScale(amounts, stacked);
  const height = (amount: number) => (100 * (amount - floor)) / range;
  const x = (index: number) => (100 * (index + 0.5)) / rows.length;
  const anchorX = anchor && x(rows.indexOf(anchor));
  const compareX = other && x(rows.indexOf(other));
  const path = stacked
    ? ''
    : amounts
        .map((amount, index) => {
          if (amount == null) return '';
          const command = amounts[index - 1] == null ? 'M' : 'L';
          return `${command}${x(index)},${100 - height(amount)}`;
        })
        .join(' ');

  return (
    <div className={styles.timeline}>
      {anchor && other && (
        <Comparison
          anchor={anchor}
          other={other}
          options={options}
          onChange={setComparison}
          perCredit={perCredit}
        />
      )}
      <figure className={styles.figure}>
        <figcaption className={styles.legend}>
          {stacked ? (
            <>
              <span>
                <i className={styles.tuition} />
                Tuition
              </span>
              <span>
                <i className={styles.fee} />
                Mandatory fee
              </span>
            </>
          ) : (
            <span>{perCredit ? 'Tuition per credit' : 'Term total'} (USD)</span>
          )}
          {amounts.some((amount) => amount == null) && <span>× Unknown</span>}
        </figcaption>
        <div className={styles.plot}>
          {ticks.map((tick) => (
            <div
              key={tick}
              className={styles.tick}
              style={{ bottom: `${height(tick)}%` }}
            >
              <span>
                {tick % 100
                  ? money(tick)
                  : (tick >= 1000000 ? compactDollars : dollars).format(
                      tick / 100,
                    )}
              </span>
            </div>
          ))}
          {anchorX != null && compareX != null && (
            <div
              className={styles.interval}
              style={{
                left: `${Math.min(anchorX, compareX)}%`,
                width: `${Math.abs(anchorX - compareX)}%`,
              }}
            />
          )}
          {anchor && anchorX != null && current != null && (
            <span
              className={styles.pin}
              style={{ left: `clamp(4.5rem, ${anchorX}%, 100% - 4.5rem)` }}
            >
              {anchor.label}
            </span>
          )}
          {other && compareX != null && (
            <span
              className={styles.reference}
              style={{ left: `clamp(4.5rem, ${compareX}%, 100% - 4.5rem)` }}
            >
              {other.label}
            </span>
          )}
          {!stacked && (
            <svg
              aria-hidden='true'
              viewBox='0 0 100 100'
              preserveAspectRatio='none'
              className={styles.line}
            >
              <path
                d={path}
                fill='none'
                stroke='currentColor'
                strokeWidth='2.5'
                vectorEffect='non-scaling-stroke'
              />
            </svg>
          )}
          <div
            className={styles.points}
            role='group'
            aria-label='Term comparison'
            onMouseLeave={() => setHovered(undefined)}
          >
            {rows.map((row, index) => {
              const amount = amounts[index];
              const available =
                amount != null && current != null && row !== anchor;
              return (
                <button
                  type='button'
                  key={row.term}
                  aria-label={`${row.label}: ${description(row)}${perCredit && row.rate != null ? `, ${money(row.rate)} per credit` : ''}`}
                  aria-current={row === anchor ? 'true' : undefined}
                  aria-pressed={available ? row === other : undefined}
                  tabIndex={row === active ? 0 : -1}
                  onMouseEnter={() => setHovered(row.term)}
                  onFocus={() => {
                    setHovered(undefined);
                    setFocused(row.term);
                  }}
                  onBlur={() => setFocused(undefined)}
                  onKeyDown={(event) => moveFocus(event, index, rows.length)}
                  onClick={(event) => {
                    event.currentTarget.focus({ preventScroll: true });
                    if (available) setComparison(row.term);
                  }}
                >
                  {amount == null ? (
                    <span className={styles.missing} aria-hidden='true'>
                      ×
                    </span>
                  ) : (
                    <>
                      {stacked &&
                        amount > 0 &&
                        row.fee != null &&
                        row.tuition != null && (
                          <>
                            <span
                              className={styles.fee}
                              style={{ height: `${height(row.fee)}%` }}
                            />
                            <span
                              className={styles.tuition}
                              style={{ height: `${height(row.tuition)}%` }}
                            />
                          </>
                        )}
                      {(!stacked ||
                        row === anchor ||
                        row === other ||
                        amount === 0) && (
                        <span
                          className={styles.dot}
                          style={{ bottom: `${height(amount)}%` }}
                        />
                      )}
                    </>
                  )}
                </button>
              );
            })}
          </div>
        </div>
        <YearAxis rows={rows} />
        <p className={styles.readout}>
          <strong>{preview.label}:</strong> {description(preview)}
          {perCredit &&
            preview.rate != null &&
            ` · ${money(preview.rate)} per credit`}
        </p>
        {other && (
          <p className={styles.hint}>
            Select a term to compare. Use the arrow keys to explore and Enter to
            pin.
          </p>
        )}
      </figure>
    </div>
  );
}
