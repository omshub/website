'use client';

import {
  memo,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react';
import type { SurveyTimeline } from './historicalWorkload';
import type { WorkloadReports } from '@/lib/supabase/publicReviews';
import styles from './WorkloadTimeline.module.css';

type TimelineProps = SurveyTimeline & {
  review: { hours: string; count: number } | null;
};

const seasons = ['Spring', 'Summer', 'Fall'];
const minColumnWidth = 64;
const plotHeight = 216;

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
    <svg width={width} height={plotHeight} aria-hidden='true'>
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
      className={styles.arrows}
      onKeyDown={(event) => navigate(event, targets, select)}
    >
      <button
        type='button'
        aria-label={`Previous ${label}`}
        aria-disabled={previous === undefined}
        onClick={() => previous !== undefined && select(previous)}
      >
        <IconChevronLeft size={18} aria-hidden='true' />
      </button>
      <button
        type='button'
        aria-label={`Next ${label}`}
        aria-disabled={next === undefined}
        onClick={() => next !== undefined && select(next)}
      >
        <IconChevronRight size={18} aria-hidden='true' />
      </button>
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
      className={styles.timeline}
      role='group'
      aria-label='Weekly workload by semester'
    >
      <div className={styles.legend}>
        <div className={styles.reviews}>
          <b>OMSHub reports</b>
          {review ? (
            <>
              <strong>{review.hours} h/wk</strong> avg.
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
        <div className={styles.survey}>
          <b>{single ? 'CIOS reading' : 'CIOS average'}</b>
          <strong>{averageHours} h/wk</strong>
          <br />
          {single ? terms[0].term : `Across ${terms.length} semesters`}
        </div>
      </div>
      <div className={styles.chart}>
        <div
          className={styles.axis}
          aria-hidden='true'
          style={{ height: plotHeight }}
        >
          {ticks.map((tick) => (
            <span key={tick}>{tick}</span>
          ))}
        </div>
        <div
          className={styles.viewport}
          ref={viewport}
          tabIndex={-1}
          onKeyDown={(event) => navigate(event, available, focusSemester)}
        >
          <div className={styles.plot}>
            {ticks.map((tick) => (
              <span
                key={tick}
                className={styles.guide}
                style={{ top: plotHeight * (1 - tick / top) }}
              />
            ))}
            <span
              className={styles.average}
              style={{ top: plotHeight * (1 - Number(averageHours) / top) }}
            />
            {columns.map((slot) => {
              const term = surveys.get(slot);
              const points = reports?.[slot];
              const active = selected === slot;
              const label = (
                <span className={styles.label} aria-hidden='true'>
                  {seasons[slot % 3]}
                  <br />
                  {Math.floor(slot / 3)}
                </span>
              );
              if (!term && !points)
                return (
                  <span
                    key={slot}
                    className={styles.gap}
                    style={{ paddingTop: plotHeight, minWidth: columnWidth }}
                  >
                    {label}
                  </span>
                );
              const name = term
                ? `${term.term}, ${term.hours} ${term.hours === 1 ? 'hour' : 'hours'} per week in CIOS`
                : semester(slot);
              return (
                <button
                  key={slot}
                  type='button'
                  ref={active ? current : null}
                  style={{ minWidth: columnWidth }}
                  aria-pressed={active}
                  aria-label={name}
                  tabIndex={active ? 0 : -1}
                  onClick={() => select(slot)}
                >
                  <span
                    className={styles.points}
                    style={{ height: plotHeight }}
                  >
                    {points && (
                      <ReportDots
                        readings={points}
                        top={top}
                        columnWidth={columnWidth}
                      />
                    )}
                  </span>
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
      {overflow && (
        <div className={styles.range}>
          Scroll through {semester(available.first)} –{' '}
          {semester(available.last)}
        </div>
      )}
      <div className={styles.selection}>
        <div className={styles.row}>
          <b>{semester(selected)}</b>
          {hasExtraTerms && (
            <Arrows targets={available} select={select} verified={false} />
          )}
        </div>
        <div role='status' aria-label='Selected semester' aria-atomic='true'>
          <span className={styles.srOnly}>{semester(selected)}</span>
          {readings ? (
            <>
              <strong>
                {total} OMSHub {total === 1 ? 'report' : 'reports'} (h/wk)
              </strong>
              <ul className={styles.distribution}>
                {readings.map(([hours, n]) => (
                  <li key={hours}>
                    {hours}
                    {n > 1 && <span> × {n}</span>}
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
          <div className={styles.detail}>
            {survey ? (
              <>
                {!single && <strong>CIOS · {survey.hours} h/wk</strong>}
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
          <div className={styles.row}>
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
