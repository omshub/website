'use client';

import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react';
import type { SurveyTerm, SurveyTimeline } from './historicalWorkload';
import styles from './WorkloadTimeline.module.css';

type TimelineProps = SurveyTimeline & {
  review: { hours: string; count: number } | null;
};

function hourScale(terms: SurveyTerm[], review: TimelineProps['review']) {
  const hours = terms.map((term) => term.hours);
  if (review) hours.push(Number(review.hours));
  const low = Math.min(...hours);
  const high = Math.max(...hours);
  const step = [1, 2, 5, 10, 20, 25].find((n) => high - low <= 4 * n) ?? 50;
  const bottom = Math.max(0, Math.floor(low / step) * step - step);
  const top = Math.max(bottom + 3 * step, Math.ceil(high / step) * step);
  return {
    ticks: Array.from(
      { length: (top - bottom) / step + 1 },
      (_, i) => top - i * step,
    ),
    position: (hours: number) => `${((top - hours) / (top - bottom)) * 100}%`,
  };
}

const seasons = ['Sp', 'Su', 'Fa'];

export default function WorkloadTimeline({
  terms,
  averageHours,
  review,
}: TimelineProps) {
  const last = terms.length - 1;
  const [index, select] = useState(last);
  const chosen = terms[index];
  const firstYear = Math.floor(terms[0].slot / 3);
  const yearCount = Math.floor(terms[last].slot / 3) - firstYear + 1;
  const slots = Array.from(
    { length: yearCount * 3 },
    (_, i) => firstYear * 3 + i,
  );
  const bySlot = new Map(terms.map((term, i) => [term.slot, i]));
  const { ticks, position } = hourScale(terms, review);
  const labelWidth =
    Math.max(...terms.map(({ hours }) => String(hours).length)) + 1;
  const viewport = useRef<HTMLDivElement>(null);
  const current = useRef<HTMLButtonElement>(null);
  const [width, setWidth] = useState(0);
  const fit = Math.floor(width / Math.max(44, labelWidth * 8));
  const columns = Math.max(1, Math.min(slots.length, fit));
  const step = Math.max(44, width / columns);

  useLayoutEffect(() => {
    const frame = viewport.current;
    if (!frame) return;
    const resize = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width > 0) setWidth(entry.contentRect.width);
    });
    resize.observe(frame);
    return () => resize.disconnect();
  }, []);

  useLayoutEffect(() => {
    const frame = viewport.current;
    if (!frame || !width) return;
    const slot = chosen.slot - firstYear * 3;
    const start = columns >= 3 ? slot - (slot % 3) : slot;
    const span = columns >= 3 ? 3 : 1;
    if (
      Math.round(start * step) < frame.scrollLeft ||
      Math.round((start + span) * step) > frame.scrollLeft + Math.round(width)
    ) {
      frame.scrollLeft = (start - Math.floor((columns - span) / 2)) * step;
    }
  }, [chosen.slot, firstYear, width, step, columns]);

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    let next;
    switch (event.key) {
      case 'ArrowLeft':
      case 'ArrowDown':
        next = index - 1;
        break;
      case 'ArrowRight':
      case 'ArrowUp':
        next = index + 1;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = last;
        break;
      default:
        return;
    }
    event.preventDefault();
    if (next < 0 || next > last) return;
    select(next);
    if (event.target === current.current) {
      viewport.current
        ?.querySelectorAll('button')
        [next].focus({ preventScroll: true });
    }
  }

  return (
    <div
      className={styles.timeline}
      role='group'
      aria-label='Weekly workload by semester'
      onKeyDown={navigate}
    >
      <div className={styles.legend}>
        <div>
          <b>CIOS hours</b>
          Semester {index + 1} of {terms.length}
        </div>
        {review && (
          <div className={styles.reviews}>
            <b>OMSHub average</b>
            <strong>{review.hours} h/wk</strong> from {review.count}{' '}
            {review.count === 1 ? 'report' : 'reports'}
          </div>
        )}
      </div>
      <div className={styles.chart}>
        <div className={styles.axis} aria-hidden='true'>
          {ticks.map((tick) => (
            <span key={tick}>{tick}</span>
          ))}
        </div>
        <div className={styles.viewport} ref={viewport} tabIndex={-1}>
          <div
            className={styles.plot}
            style={{
              width: step * slots.length,
              gridTemplateColumns: `repeat(${slots.length}, minmax(44px, 1fr))`,
            }}
          >
            {ticks.map((tick) => (
              <span
                key={tick}
                className={styles.guide}
                style={{ top: position(tick) }}
              />
            ))}
            {review && (
              <span
                className={styles.average}
                style={{ top: position(Number(review.hours)) }}
              />
            )}
            {slots.map((slot) => {
              const i = bySlot.get(slot);
              if (i === undefined)
                return <span key={slot} className={styles.gap} />;
              const { term, hours } = terms[i];
              const active = i === index;
              return (
                <button
                  key={slot}
                  type='button'
                  ref={active ? current : null}
                  aria-pressed={active}
                  aria-label={`${term}, ${hours} ${hours === 1 ? 'hour' : 'hours'} per week`}
                  tabIndex={active ? 0 : -1}
                  onClick={() => select(i)}
                >
                  <span style={{ top: position(hours) }}>{hours}</span>
                </button>
              );
            })}
            {slots.map((slot) => (
              <span
                key={`season-${slot}`}
                className={styles.season}
                aria-hidden='true'
              >
                {seasons[slot % 3]}
              </span>
            ))}
            {slots
              .filter((slot) => slot % 3 === 0)
              .map((slot) => (
                <span
                  key={`year-${slot}`}
                  className={styles.year}
                  aria-hidden='true'
                >
                  {slot / 3}
                </span>
              ))}
          </div>
        </div>
      </div>
      <div className={styles.selection}>
        <div className={styles.summary}>
          <b>CIOS average</b>
          <strong>{averageHours} h/wk</strong>
          <span>Across {terms.length} semesters</span>
        </div>
        <div
          role='status'
          aria-label='Selected CIOS semester'
          aria-atomic='true'
        >
          <b>{chosen.term}</b>
          <strong>{chosen.hours} h/wk</strong>
          <span>
            CIOS section {chosen.section}, {chosen.responses}{' '}
            {chosen.responses === 1 ? 'response' : 'responses'}
          </span>
        </div>
        <button
          type='button'
          aria-label='Previous verified semester'
          aria-disabled={index === 0}
          onClick={() => select(Math.max(0, index - 1))}
        >
          <IconChevronLeft size={18} aria-hidden='true' />
        </button>
        <button
          type='button'
          aria-label='Next verified semester'
          aria-disabled={index === last}
          onClick={() => select(Math.min(last, index + 1))}
        >
          <IconChevronRight size={18} aria-hidden='true' />
        </button>
      </div>
      {slots.length > terms.length && (
        <div className={styles.note}>
          Striped semesters have no verified CIOS result.
        </div>
      )}
    </div>
  );
}
