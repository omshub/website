'use client';

import {
  memo,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { ActionIcon, Button } from '@mantine/core';
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react';
import type { SurveyTimeline } from './historicalWorkload';
import type { WorkloadReports } from '@/lib/supabase/publicReviews';

type TimelineProps = SurveyTimeline & {
  review: { hours: string; count: number } | null;
};

const seasons = ['Spring', 'Summer', 'Fall'];
const minColumnWidth = 64;
const plotHeight = 216;

const timelineButton =
  'touch-manipulation focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-(--sea) not-aria-disabled:hover:bg-(--sea)/10';
const arrowButton = `${timelineButton} bg-(--paper) aria-disabled:cursor-default aria-disabled:border-(--guide) aria-disabled:bg-transparent aria-disabled:text-(--muted)`;
const semesterButton = {
  root: `${timelineButton} h-auto flex-[1_0_auto] snap-start overflow-visible border-0 p-0 [font:inherit] before:hidden not-aria-pressed:font-normal aria-pressed:bg-(--sea)/9 aria-pressed:font-bold aria-pressed:shadow-[inset_0_-3px_var(--sea)] forced-colors:aria-pressed:outline-3 forced-colors:aria-pressed:-outline-offset-3 forced-colors:aria-pressed:outline-[Highlight]`,
  inner: 'contents',
  label: 'contents',
};
const legendLabel =
  'mb-[0.2rem] flex items-center gap-1.5 text-[0.9375rem] @max-[24rem]:text-[0.875rem] @max-[18rem]:gap-1 @max-[18rem]:text-[0.8125rem]';
const selectionRow = 'col-span-full flex items-center justify-between gap-2';

function semester(slot: number) {
  return `${seasons[slot % 3]} ${Math.floor(slot / 3)}`;
}

function calendar({ terms, reports, averageHours }: SurveyTimeline) {
  const surveys = new Map(terms.map((term) => [term.slot, term]));
  const available = new Set(surveys.keys());
  let high = Number(averageHours);
  let count = 0;
  for (const [key, readings] of Object.entries(reports ?? {})) {
    available.add(Number(key));
    for (const [hours, frequency] of readings) {
      high = Math.max(high, hours);
      count += frequency;
    }
  }
  const slots = [...available].sort((a, b) => a - b);
  const start = slots[0];
  const end = slots[slots.length - 1];
  const step = [1, 2, 5, 10, 20, 25, 30].find((n) => high <= 6 * n) ?? 30;
  const top = Math.max(3, Math.ceil(high / step)) * step;
  return {
    surveys,
    slots,
    count,
    top,
    columns: Array.from({ length: end - start + 1 }, (_, i) => start + i),
    ticks: Array.from({ length: top / step + 1 }, (_, i) => top - i * step),
  };
}

const ReportDots = memo(function ReportDots({
  readings,
  top,
  columnWidth,
}: {
  readings: WorkloadReports[number];
  top: number;
  columnWidth: number;
}) {
  // Fill the nearest free horizontal lane without moving a report off its hour.
  const previous: number[] = [];
  const dots = [];
  for (const [hours, count] of readings) {
    const height = (hours / top) * plotHeight;
    let lane = 0;
    for (let i = 0; i < count; i++) {
      while (lane < previous.length && height - previous[lane] < 7) lane++;
      previous[lane] = height;
      const offset = lane % 2 ? -(lane + 1) / 2 : lane / 2;
      dots.push({ offset, y: plotHeight - height });
      lane++;
    }
  }
  const radius = previous.length > 9 ? 2 : 3;
  const spacing = radius === 3 ? 6.5 : 5;
  const required = 12 + Math.floor(previous.length / 2) * 2 * spacing;
  const width = Math.ceil(required / columnWidth) * columnWidth;
  return (
    <svg
      className='relative z-2 mx-auto block overflow-visible fill-(--figure) forced-colors:fill-[CanvasText]'
      width={width}
      height={plotHeight}
      aria-hidden='true'
    >
      {dots.map(({ offset, y }, i) => (
        <circle key={i} cx={width / 2 + offset * spacing} cy={y} r={radius} />
      ))}
    </svg>
  );
});

type Navigation = {
  previous?: number;
  next?: number;
  first: number;
  last: number;
};

function navigate(
  event: KeyboardEvent<HTMLDivElement>,
  targets: Navigation,
  select: (slot: number) => void,
) {
  let slot;
  switch (event.key) {
    case 'ArrowLeft':
    case 'ArrowDown':
      slot = targets.previous;
      break;
    case 'ArrowRight':
    case 'ArrowUp':
      slot = targets.next;
      break;
    case 'Home':
      slot = targets.first;
      break;
    case 'End':
      slot = targets.last;
      break;
    default:
      return;
  }
  event.preventDefault();
  if (slot !== undefined) select(slot);
}

function Arrows({
  targets,
  select,
  verified,
}: {
  targets: Navigation;
  select: (slot: number) => void;
  verified: boolean;
}) {
  const { previous, next } = targets;
  const label = verified ? 'verified semester' : 'semester with data';
  return (
    <div
      className='flex gap-2'
      onKeyDown={(event) => navigate(event, targets, select)}
    >
      <ActionIcon
        type='button'
        variant='outline'
        color='var(--sea)'
        size='xl'
        className={arrowButton}
        aria-label={`Previous ${label}`}
        aria-disabled={previous === undefined}
        onClick={() => previous !== undefined && select(previous)}
      >
        <IconChevronLeft size={18} aria-hidden='true' />
      </ActionIcon>
      <ActionIcon
        type='button'
        variant='outline'
        color='var(--sea)'
        size='xl'
        className={arrowButton}
        aria-label={`Next ${label}`}
        aria-disabled={next === undefined}
        onClick={() => next !== undefined && select(next)}
      >
        <IconChevronRight size={18} aria-hidden='true' />
      </ActionIcon>
    </div>
  );
}

export default function WorkloadTimeline({
  terms,
  averageHours,
  review,
  reports,
}: TimelineProps) {
  const { surveys, slots, columns, count, top, ticks } = useMemo(
    () => calendar({ terms, reports, averageHours }),
    [terms, reports, averageHours],
  );
  const [selected, select] = useState(terms[terms.length - 1].slot);
  const index = slots.indexOf(selected);
  const survey = surveys.get(selected);
  const readings = reports?.[selected];
  const total =
    readings?.reduce((sum, [, frequency]) => sum + frequency, 0) ?? 0;
  const [frameWidth, setFrameWidth] = useState(0);
  const visible = Math.max(1, Math.floor(frameWidth / minColumnWidth));
  const columnWidth = Math.max(minColumnWidth, frameWidth / visible);
  const [overflow, setOverflow] = useState(false);
  const viewport = useRef<HTMLDivElement>(null);
  const current = useRef<HTMLButtonElement>(null);
  const single = terms.length === 1;
  const hasExtraTerms = slots.length > terms.length;
  const available = {
    previous: slots[index - 1],
    next: slots[index + 1],
    first: slots[0],
    last: slots[slots.length - 1],
  };

  useLayoutEffect(() => {
    const frame = viewport.current;
    const target = current.current;
    if (!frame || !target) return;
    const left = target.offsetLeft;
    const width = target.offsetWidth;
    if (
      left < frame.scrollLeft ||
      left + width > frame.scrollLeft + frame.clientWidth
    ) {
      const before = Math.floor(
        (frame.clientWidth - width) / (2 * columnWidth),
      );
      frame.scrollLeft = left - Math.max(0, before) * columnWidth;
    }
  }, [selected, columns, columnWidth, frameWidth]);

  useLayoutEffect(() => {
    const frame = viewport.current;
    if (!frame) return;
    const resize = new ResizeObserver(([entry]) => {
      setFrameWidth(entry.contentRect.width);
      setOverflow(frame.scrollWidth > frame.clientWidth);
    });
    resize.observe(frame);
    return () => resize.disconnect();
  }, [columnWidth, columns]);

  function focusSemester(slot: number) {
    select(slot);
    viewport.current
      ?.querySelectorAll('button')
      [slots.indexOf(slot)].focus({ preventScroll: true });
  }

  return (
    <div
      className='@container [--plot-height:216px] [--paper:var(--mantine-color-body)] dark:[--paper:#142932]'
      role='group'
      aria-label='Weekly workload by semester'
    >
      <div className='mt-3.5 flex flex-wrap justify-between gap-3 text-[0.8125rem] @max-[18rem]:gap-1.5 @max-[18rem]:text-[0.75rem]'>
        <div>
          <b
            className={`${legendLabel} text-(--figure) before:size-2.5 before:rounded-full before:bg-current`}
          >
            OMSHub reports
          </b>
          {review ? (
            <>
              <strong className='text-(--figure)'>{review.hours} h/wk</strong>{' '}
              avg.
              <br />
              {review.count} {review.count === 1 ? 'review' : 'reviews'}
            </>
          ) : reports === null ? (
            'Unavailable'
          ) : count === 0 ? (
            'None reported'
          ) : (
            `${count} ${count === 1 ? 'report' : 'reports'}`
          )}
        </div>
        <div className='text-right'>
          <b
            className={`${legendLabel} justify-end text-(--sea) before:w-5 before:border-0 before:border-t-2 before:border-dashed @max-[18rem]:before:w-3.5`}
          >
            {single ? 'CIOS reading' : 'CIOS average'}
          </b>
          <strong className='text-(--sea)'>{averageHours} h/wk</strong>
          <br />
          {single ? terms[0].term : `Across ${terms.length} semesters`}
        </div>
      </div>
      <div className='mt-2 mb-1 grid grid-cols-[auto_minmax(0,1fr)] gap-2 text-[0.8125rem]'>
        <div
          className='mt-4 flex h-(--plot-height) flex-col items-end justify-between leading-[0]'
          aria-hidden='true'
        >
          {ticks.map((tick) => (
            <span key={tick}>{tick}</span>
          ))}
        </div>
        <div
          className='snap-x snap-mandatory overflow-x-auto pt-4 pb-1 [scrollbar-width:thin]'
          ref={viewport}
          tabIndex={-1}
          onKeyDown={(event) => navigate(event, available, focusSemester)}
        >
          <div className='relative flex w-max min-w-full text-center'>
            {ticks.map((tick) => (
              <span
                key={tick}
                className='pointer-events-none absolute w-full border-0 border-t border-solid border-(--guide)'
                style={{ top: plotHeight * (1 - tick / top) }}
              />
            ))}
            <span
              className='pointer-events-none absolute z-1 w-full -translate-y-1/2 border-0 border-t-2 border-dashed border-(--sea)'
              style={{ top: plotHeight * (1 - Number(averageHours) / top) }}
            />
            {columns.map((slot) => {
              const term = surveys.get(slot);
              const points = reports?.[slot];
              const active = selected === slot;
              const label = (
                <span className='block pt-3 pb-1.5' aria-hidden='true'>
                  {seasons[slot % 3]}
                  <br />
                  {Math.floor(slot / 3)}
                </span>
              );
              if (!term && !points)
                return (
                  <span
                    key={slot}
                    className='relative flex-[1_0_auto] snap-start bg-[repeating-linear-gradient(-45deg,transparent_0_5px,var(--guide)_5px_7px)] pt-(--plot-height) *:bg-(--paper)'
                    style={{ minWidth: columnWidth }}
                  >
                    {label}
                  </span>
                );
              const name = term
                ? `${term.term}, ${term.hours} ${term.hours === 1 ? 'hour' : 'hours'} per week in CIOS`
                : semester(slot);
              return (
                <Button
                  key={slot}
                  type='button'
                  ref={active ? current : null}
                  variant='transparent'
                  color='var(--sea)'
                  radius={0}
                  classNames={semesterButton}
                  style={{ minWidth: columnWidth }}
                  aria-pressed={active}
                  aria-label={name}
                  tabIndex={active ? 0 : -1}
                  onClick={() => select(slot)}
                >
                  <span className='block h-(--plot-height) shadow-[inset_1px_0_var(--guide)]'>
                    {points && (
                      <ReportDots
                        readings={points}
                        top={top}
                        columnWidth={columnWidth}
                      />
                    )}
                  </span>
                  {label}
                </Button>
              );
            })}
          </div>
        </div>
      </div>
      {overflow && (
        <div className='mt-2 mb-3 text-center text-[0.8125rem]'>
          Scroll through {semester(available.first)} –{' '}
          {semester(available.last)}
        </div>
      )}
      <div className='grid grid-cols-1 items-center gap-x-3 gap-y-1.5 rounded-[0.625rem] bg-[#e7f5f3] p-3.5 dark:bg-[#183c42] @max-[24rem]:gap-x-2 @max-[24rem]:p-2.5'>
        <div className={selectionRow}>
          <b className='text-[1rem] text-(--ink)'>{semester(selected)}</b>
          {hasExtraTerms && (
            <Arrows targets={available} select={select} verified={false} />
          )}
        </div>
        <div
          className='grid gap-1.5'
          role='status'
          aria-label='Selected semester'
          aria-atomic='true'
        >
          <span className='sr-only'>{semester(selected)}</span>
          {readings ? (
            <>
              <strong className='text-(--figure)'>
                {total} OMSHub {total === 1 ? 'report' : 'reports'} (h/wk)
              </strong>
              <ul className='m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-(--ink)'>
                {readings.map(([hours, n]) => (
                  <li key={hours} className='wrap-anywhere'>
                    {hours}
                    {n > 1 && (
                      <span className='whitespace-nowrap text-(--figure)'>
                        {' '}
                        × {n}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <div>
              {reports === null
                ? 'OMSHub reports unavailable.'
                : 'No OMSHub workload reports.'}
            </div>
          )}
          <div className='mt-1 border-0 border-t border-solid border-(--guide) pt-2 text-(--ink)'>
            {survey ? (
              <>
                {!single && (
                  <strong className='block text-[1rem] text-(--sea)'>
                    CIOS · {survey.hours} h/wk
                  </strong>
                )}
                <span>
                  {single && 'CIOS '}Section {survey.section},{' '}
                  {survey.responses}{' '}
                  {survey.responses === 1 ? 'response' : 'responses'}
                </span>
              </>
            ) : (
              'No verified CIOS reading.'
            )}
          </div>
        </div>
        {!single && (
          <div className={selectionRow}>
            <span>
              {survey
                ? `CIOS · ${terms.indexOf(survey) + 1} of ${terms.length}`
                : 'CIOS semesters'}
            </span>
            <Arrows
              targets={{
                previous: terms.findLast((term) => term.slot < selected)?.slot,
                next: terms.find((term) => term.slot > selected)?.slot,
                first: terms[0].slot,
                last: terms[terms.length - 1].slot,
              }}
              select={select}
              verified
            />
          </div>
        )}
      </div>
      {count > 0 && (
        <p>
          Each dot is one OMSHub report. Select a semester for exact hours and
          counts.
        </p>
      )}
      {columns.length > slots.length && (
        <p>
          Striped semesters have no{' '}
          {reports === null ? 'verified CIOS reading' : 'data'}.
        </p>
      )}
    </div>
  );
}
