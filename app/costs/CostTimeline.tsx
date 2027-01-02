import { useState, type KeyboardEvent } from 'react';
import { ActionIcon, NativeSelect } from '@mantine/core';
import { IconChevronRight } from '@tabler/icons-react';
import type { HistoryRow } from './CostHistory';
import { money } from './format';

const stepButton =
  'touch-manipulation border-st-edge bg-st-surface text-st-ink enabled:hover:bg-st-subtle disabled:cursor-default disabled:opacity-45';
const termButton = {
  root: 'group h-full min-h-0 min-w-0 flex-1 touch-manipulation overflow-visible border-0 text-inherit hover:z-2 hover:bg-st-link/14 focus-visible:z-2 focus-visible:bg-st-link/14 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-st-focus',
  icon: 'flex-col justify-end',
};
const feeColor =
  'bg-st-gold shadow-[inset_0_-1px_var(--color-st-canvas),inset_0_1px_var(--color-st-ink)]';

function Marker({
  variant,
  bottom,
}: {
  variant: 'selected' | 'compared' | 'other';
  bottom?: number;
}) {
  const shape =
    variant === 'selected'
      ? 'z-1 size-3 rounded-full border-2 border-solid border-st-canvas bg-st-ink shadow-[0_0_0_1px_var(--color-st-ink)]'
      : variant === 'compared'
        ? 'z-1 size-3 rounded-xs border-2 border-solid border-st-ink bg-st-canvas'
        : 'size-1.25 rounded-full bg-st-brand';
  return (
    <span
      aria-hidden='true'
      className={`box-border shrink-0 ${shape} ${bottom === undefined ? '' : 'absolute translate-y-1/2 group-hover:shadow-[0_0_0_3px_var(--color-st-focus)] group-focus-visible:shadow-[0_0_0_3px_var(--color-st-focus)] max-[44.01rem]:max-h-2 max-[44.01rem]:max-w-[95%]'}`}
      style={bottom === undefined ? undefined : { bottom: `${bottom}%` }}
    />
  );
}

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
    <div className='col-start-2 row-start-1 items-center gap-6 rounded-lg border border-t-3 border-solid border-st-line border-t-st-gold bg-st-surface p-3 min-[44.01rem]:grid min-[44.01rem]:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] min-[44.01rem]:p-4 min-[60.01rem]:block min-[60.01rem]:p-5'>
      <div className='flex items-end gap-2 group-disabled/estimator:hidden print:hidden'>
        <NativeSelect
          label='Compare with'
          size='md'
          classNames={{
            root: 'min-w-0 flex-1',
            label: 'mb-1 text-sm font-semibold text-st-ink',
            input:
              'min-h-11 cursor-pointer touch-manipulation rounded-md border-st-edge bg-st-surface pl-2 text-st-ink hover:bg-st-subtle focus:border-st-focus',
          }}
          value={other.term}
          onChange={(event) => onChange(event.currentTarget.value)}
        >
          {options.map(({ term, label }) => (
            <option key={term} value={term}>
              {label}
            </option>
          ))}
        </NativeSelect>
        <ActionIcon
          type='button'
          variant='default'
          size='xl'
          className={stepButton}
          aria-label='Earlier comparison term'
          disabled={index === 0}
          onClick={() => onChange(options[index - 1].term)}
        >
          <IconChevronRight
            aria-hidden='true'
            size={18}
            className='rotate-180'
          />
        </ActionIcon>
        <ActionIcon
          type='button'
          variant='default'
          size='xl'
          className={stepButton}
          aria-label='Later comparison term'
          disabled={index === options.length - 1}
          onClick={() => onChange(options[index + 1].term)}
        >
          <IconChevronRight aria-hidden='true' size={18} />
        </ActionIcon>
      </div>
      <div aria-live='polite' aria-atomic='true'>
        <div
          className='my-2 flex flex-wrap items-baseline gap-2 text-base font-semibold text-st-brand min-[44.01rem]:mt-0 min-[44.01rem]:mb-3 min-[60.01rem]:mt-3'
          aria-label='Change from comparison term'
          role='group'
        >
          <strong className='text-3xl leading-tight font-semibold tracking-[-.03em]'>
            {signedMoney(delta)}
          </strong>
          {previous > 0 && (
            <span>
              {delta > 0 ? '+' : ''}
              {((delta / previous) * 100).toFixed(1)}%
            </span>
          )}
          {perCredit && ' per credit'}
        </div>
        <div className='my-1.5 flex items-center gap-2'>
          <Marker variant='selected' />
          Selected: {anchor.label}{' '}
          <strong className='ml-auto font-semibold'>{money(current)}</strong>
        </div>
        <div className='my-1.5 flex items-center gap-2'>
          <Marker variant='compared' />
          vs. {other.label}{' '}
          <strong className='ml-auto font-semibold'>{money(previous)}</strong>
        </div>
        {!perCredit &&
          anchor.tuition != null &&
          other.tuition != null &&
          anchor.fee != null &&
          other.fee != null && (
            <div
              className='mt-2 flex flex-wrap items-center justify-between gap-2 border-0 border-t border-solid border-st-line pt-2 text-st-muted min-[60.01rem]:mt-3.5 min-[60.01rem]:pt-2.5 [&_strong]:text-[.9375rem] [&_strong]:font-semibold [&_strong]:text-st-ink min-[60.01rem]:[&_strong]:block min-[60.01rem]:[&_strong]:text-lg'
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
    <div
      className='mr-2 mb-3 ml-15 flex text-xs text-st-muted'
      aria-hidden='true'
    >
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
          <span
            key={year}
            className='relative h-[calc(1lh+.5rem)] min-w-0 before:block before:h-1 before:border-0 before:border-l before:border-solid before:border-st-edge'
            style={{ flex: count }}
          >
            {(narrow || wide) && (
              <span
                className={`absolute top-2 w-max whitespace-nowrap ${
                  !endpoint || last === 0
                    ? 'left-1/2 -translate-x-1/2'
                    : index === 0
                      ? 'left-0'
                      : 'right-0'
                } ${!narrow ? 'max-[44.01rem]:hidden' : !wide ? 'min-[44.01rem]:hidden' : ''}`}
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
    <div className='flex flex-col gap-4 border-0 border-b border-solid border-st-line pb-5 min-[60.01rem]:grid min-[60.01rem]:grid-cols-[minmax(0,1fr)_20rem] min-[60.01rem]:items-start min-[60.01rem]:gap-6 min-[60.01rem]:border-t min-[60.01rem]:pt-5 print:break-inside-avoid'>
      {anchor && other && (
        <Comparison
          anchor={anchor}
          other={other}
          options={options}
          onChange={setComparison}
          perCredit={perCredit}
        />
      )}
      <figure className='col-start-1 row-start-1 m-0 min-w-0 only:col-span-full print:break-inside-avoid print:[print-color-adjust:exact]'>
        <figcaption className='flex flex-wrap items-center gap-4 text-[.8125rem] font-semibold text-st-muted'>
          {stacked ? (
            <>
              <span className='flex items-center gap-2'>
                <i className='size-3.5 rounded-xs bg-st-brand' />
                Tuition
              </span>
              <span className='flex items-center gap-2'>
                <i className={`size-3.5 rounded-xs ${feeColor}`} />
                Mandatory fee
              </span>
            </>
          ) : (
            <span>{perCredit ? 'Tuition per credit' : 'Term total'} (USD)</span>
          )}
          {amounts.some((amount) => amount == null) && <span>× Unknown</span>}
        </figcaption>
        <div className='relative mt-9 mr-2 mb-8 ml-15 h-[clamp(10rem,21vh,13rem)]'>
          {ticks.map((tick) => (
            <div
              key={tick}
              className='absolute inset-x-0 border-0 border-t border-solid border-st-line'
              style={{ bottom: `${height(tick)}%` }}
            >
              <span className='absolute top-0 right-[calc(100%+.625rem)] -translate-y-1/2 text-xs whitespace-nowrap text-st-muted'>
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
              className='absolute inset-y-0 bg-st-gold/15'
              style={{
                left: `${Math.min(anchorX, compareX)}%`,
                width: `${Math.abs(anchorX - compareX)}%`,
              }}
            />
          )}
          {anchor && anchorX != null && current != null && (
            <span
              className='absolute bottom-[calc(100%+.625rem)] flex -translate-x-1/2 items-center gap-1.5 text-[.8125rem] font-semibold whitespace-nowrap'
              style={{ left: `clamp(4.5rem, ${anchorX}%, 100% - 4.5rem)` }}
            >
              <Marker variant='selected' />
              {anchor.label}
            </span>
          )}
          {other && compareX != null && (
            <span
              className='absolute top-[calc(100%+.625rem)] flex -translate-x-1/2 items-center gap-1.5 text-[.8125rem] font-semibold whitespace-nowrap'
              style={{ left: `clamp(4.5rem, ${compareX}%, 100% - 4.5rem)` }}
            >
              <Marker variant='compared' />
              {other.label}
            </span>
          )}
          {!stacked && (
            <svg
              aria-hidden='true'
              viewBox='0 0 100 100'
              preserveAspectRatio='none'
              className='absolute inset-0 size-full overflow-visible text-st-brand'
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
            className='absolute inset-0 flex size-full'
            role='group'
            aria-label='Term comparison'
            onMouseLeave={() => setHovered(undefined)}
          >
            {rows.map((row, index) => {
              const amount = amounts[index];
              const available =
                amount != null && current != null && row !== anchor;
              return (
                <ActionIcon
                  type='button'
                  key={row.term}
                  variant='transparent'
                  radius={0}
                  classNames={termButton}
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
                  {(row === anchor || row === other) && (
                    <span
                      aria-hidden='true'
                      className={`absolute h-[calc(100%+.375rem)] border-0 border-l border-st-ink ${row === other ? 'top-0 border-dashed' : 'bottom-0 border-solid'}`}
                    />
                  )}
                  {amount == null ? (
                    <span className='mb-2 font-semibold' aria-hidden='true'>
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
                              className={`w-[min(75%,3rem)] shrink-0 ${feeColor}`}
                              style={{ height: `${height(row.fee)}%` }}
                            />
                            <span
                              className='w-[min(75%,3rem)] shrink-0 bg-st-brand'
                              style={{ height: `${height(row.tuition)}%` }}
                            />
                          </>
                        )}
                      {(!stacked ||
                        row === anchor ||
                        row === other ||
                        amount === 0) && (
                        <Marker
                          variant={
                            row === anchor
                              ? 'selected'
                              : row === other
                                ? 'compared'
                                : 'other'
                          }
                          bottom={height(amount)}
                        />
                      )}
                    </>
                  )}
                </ActionIcon>
              );
            })}
          </div>
        </div>
        <YearAxis rows={rows} />
        <p className='m-0 min-h-12 text-sm min-[44.01rem]:min-h-0 min-[44.01rem]:text-[.9375rem]'>
          <strong>{preview.label}:</strong> {description(preview)}
          {perCredit &&
            preview.rate != null &&
            ` · ${money(preview.rate)} per credit`}
        </p>
        {other && (
          <p className='m-0 text-[.8125rem] text-st-muted group-disabled/estimator:hidden print:hidden'>
            Select a term to compare. Use the arrow keys to explore and Enter to
            pin.
          </p>
        )}
      </figure>
    </div>
  );
}
