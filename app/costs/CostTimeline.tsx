import { useState, type KeyboardEvent } from 'react';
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
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

function dollarScale(maxCents: number) {
  if (!maxCents) return [0];
  const target = maxCents / 100 / 4;
  const unit = 10 ** Math.max(0, Math.floor(Math.log10(target)));
  const step = Math.ceil(
    ([1, 2, 2.5, 5].find((n) => n * unit >= target) ?? 10) * unit,
  );
  const count = Math.ceil(maxCents / (100 * step));
  return Array.from({ length: count + 1 }, (_, i) => i * step);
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

function YearAxis({ rows }: { rows: HistoryRow[] }) {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const year = row.term.slice(0, 4);
    counts.set(year, (counts.get(year) ?? 0) + 1);
  }
  const stride = Math.ceil(counts.size / 4);
  return (
    <div className={styles.years} aria-hidden='true'>
      {Array.from(counts, ([year, count], index) => (
        <span key={year} style={{ flex: count }}>
          <span
            className={
              index % stride || (index > 0 && counts.size - 1 - index < stride)
                ? styles.minor
                : undefined
            }
          >
            {year}
          </span>
        </span>
      ))}
    </div>
  );
}

export default function CostTimeline({
  rows,
  selected,
  perCredit,
}: {
  rows: HistoryRow[];
  selected: string | undefined;
  perCredit: boolean;
}) {
  const [comparison, setComparison] = useState<string>();
  const [hovered, setHovered] = useState<string>();
  const [focused, setFocused] = useState<string>();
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
  const previous = other ? value(other) : null;
  const delta = current != null && previous != null ? current - previous : null;
  const sign = delta && delta > 0 ? '+' : '';
  const active =
    rows.find((row) => row.term === focused) ?? anchor ?? rows[rows.length - 1];
  const preview =
    rows.find((row) => row.term === hovered) ??
    (focused ? active : (other ?? active));
  const ticks = dollarScale(Math.max(...rows.map((row) => value(row) ?? 0)));
  const ceiling = ticks[ticks.length - 1] * 100;

  return (
    <>
      {anchor &&
        other &&
        delta != null &&
        current != null &&
        previous != null && (
          <div className={styles.comparison}>
            <div
              aria-live='polite'
              aria-atomic='true'
              className={styles.summary}
            >
              <span className={styles.selected}>
                Selected: {anchor.label} <strong>{money(current)}</strong>
              </span>
              <span className={styles.compared}>
                vs. {other.label} <strong>{money(previous)}</strong>
              </span>
              <strong>
                {sign}
                {money(delta)}
                {previous > 0 &&
                  anchor.term > other.term &&
                  ` (${sign}${((delta / previous) * 100).toFixed(1)}%)`}
                {perCredit && ' per credit'}
              </strong>
            </div>
            <label className={styles.choose}>
              Compare with
              <select
                value={other.term}
                onChange={(event) => setComparison(event.currentTarget.value)}
              >
                {options.map((row) => (
                  <option key={row.term} value={row.term}>
                    {row.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
      <figure className={styles.figure}>
        <figcaption className={styles.legend}>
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
          <span className={styles.readout}>
            <strong>{preview.label}:</strong> {description(preview)}
            {perCredit &&
              preview.rate !== null &&
              ` · ${money(preview.rate)} per credit`}
          </span>
        </figcaption>
        <div className={styles.plot}>
          {ticks.map((tick, index) => (
            <div
              key={tick}
              className={styles.tick}
              style={{
                bottom: `${(index * 100) / Math.max(1, ticks.length - 1)}%`,
              }}
            >
              <span>
                {(tick >= 10000 ? compactDollars : dollars).format(tick)}
              </span>
            </div>
          ))}
          <div
            className={styles.columns}
            role='group'
            aria-label='Term comparison'
            onMouseLeave={() => setHovered(undefined)}
          >
            {rows.map((row, index) => {
              const amount = value(row);
              const available =
                amount != null && current != null && row !== anchor;
              const tuition = perCredit ? row.rate : row.tuition;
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
                  ) : amount === 0 ? (
                    <span className={styles.zero} />
                  ) : (
                    <>
                      {!perCredit && row.fee != null && (
                        <span
                          className={styles.fee}
                          style={{ height: `${(row.fee * 100) / ceiling}%` }}
                        />
                      )}
                      {tuition != null && (
                        <span
                          className={styles.tuition}
                          style={{ height: `${(tuition * 100) / ceiling}%` }}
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
      </figure>
      <p className={styles.hint}>
        {rows.length > 1 && 'Terms run from left to right. '}
        {other
          ? 'Select a column to compare, or use the arrow keys and Enter.'
          : 'Focus a column for its breakdown.'}{' '}
        {rows.some((row) => value(row) == null) &&
          'A cross means the amount is unknown.'}
      </p>
    </>
  );
}
