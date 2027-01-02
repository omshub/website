'use client';

import {
  useId,
  useMemo,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from 'react';
import { Text, Title, Tooltip } from '@mantine/core';
import { useElementSize } from '@mantine/hooks';
import type { SurveyTimeline } from './historicalWorkload';
import {
  semester,
  workloadPlot,
  workloadSeries,
  type WorkloadSeries,
} from './workloadPlot';

function WorkloadChart({
  series,
  reportsAvailable,
}: {
  series: WorkloadSeries;
  reportsAvailable: boolean;
}) {
  const description = useId();
  const tooltip = useId();
  const { ref, width: measured } = useElementSize();
  const width = Math.max(40, measured || 320);
  const { height, left, right, y, radius, dots, labels, years } = useMemo(
    () => workloadPlot(series, width),
    [series, width],
  );
  const [selected, select] = useState<number | null>(null);
  const active = selected === null ? null : dots[selected];

  function navigate(event: KeyboardEvent<SVGSVGElement>) {
    switch (event.key) {
      case 'ArrowLeft':
      case 'ArrowDown':
        select(((selected ?? 0) + dots.length - 1) % dots.length);
        break;
      case 'ArrowRight':
      case 'ArrowUp':
        select(((selected ?? -1) + 1) % dots.length);
        break;
      case 'Home':
        select(0);
        break;
      case 'End':
        select(dots.length - 1);
        break;
      case 'Escape':
        select(null);
        break;
      default:
        return;
    }
    event.preventDefault();
  }

  function inspect(event: MouseEvent<SVGSVGElement>) {
    const target = event.target;
    if (target instanceof SVGElement && target.dataset.point !== undefined) {
      select(Number(target.dataset.point));
      return;
    }
    // A tap near a small dot should inspect the closest reading, not a neighbor.
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    let nearest = null;
    let distance = 22 ** 2;
    for (let i = 0; i < dots.length; i++) {
      const d = (dots[i].cx - x) ** 2 + (dots[i].cy - y) ** 2;
      if (d < distance) {
        distance = d;
        nearest = i;
      }
    }
    select(nearest);
  }

  return (
    <div ref={ref} className='relative mt-3'>
      <svg
        className='block touch-manipulation fill-[#4b6272] text-[11px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--dot) dark:fill-[#bac1c8] @min-[570px]:text-[12px]'
        width='100%'
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role='img'
        tabIndex={0}
        aria-label='Weekly hours by semester. Use arrow keys to inspect values.'
        aria-describedby={`${description} ${tooltip}`}
        onKeyDown={navigate}
        onBlur={() => select(null)}
        onPointerLeave={(event) => {
          if (event.pointerType !== 'touch') select(null);
        }}
        onPointerCancel={() => select(null)}
        onPointerDown={inspect}
        onClick={inspect}
      >
        <desc id={description}>
          Weekly hours from Georgia Tech CIOS semester averages via SGA Course
          Critique
          {reportsAvailable
            ? ' and OMSHub reports.'
            : '. OMSHub reports unavailable.'}{' '}
          The shaded band shows the middle 50%.
        </desc>
        <rect
          x={left}
          y={y(series.q3)}
          width={right - left}
          height={y(series.q1) - y(series.q3)}
          className='fill-(--band)'
        />
        <g className='[&_line]:stroke-[#d8e1e8] dark:[&_line]:stroke-[#414448]'>
          {[0, 10, 20, 30, 40].map((tick) => (
            <g key={tick}>
              <line x1={left} x2={right} y1={y(tick)} y2={y(tick)} />
              <text x={left - 6} y={y(tick) + 4} textAnchor='end'>
                {tick}
              </text>
            </g>
          ))}
          <line x1={left} x2={right} y1={26} y2={26} strokeDasharray='4 4' />
          <text x={left - 3} y={17} textAnchor='end'>
            &gt;40
          </text>
        </g>
        {years.map(({ center, year, label }) => (
          <text key={year} x={center} y={height - 5} textAnchor='middle'>
            {label}
          </text>
        ))}
        <g
          className='cursor-pointer fill-(--dot) stroke-white dark:stroke-[#1a1b1e]'
          strokeWidth={0.5}
        >
          {dots.map(({ cx, cy }, index) => (
            <circle
              key={index}
              data-point={index}
              cx={cx}
              cy={cy}
              r={selected === index ? radius + 1.5 : radius}
              fillOpacity={selected === index ? 1 : 0.85}
              onPointerEnter={() => select(index)}
            />
          ))}
        </g>
        {labels.map(({ slot, text, position }) => (
          <text key={slot} x={position} y={17} fontWeight={600}>
            {text}
          </text>
        ))}
      </svg>
      <div id={tooltip} aria-live='polite' aria-atomic='true'>
        {selected !== null && (
          <span className='sr-only'>
            Point {selected + 1} of {dots.length}.
          </span>
        )}
        {active && (
          <Tooltip
            key={selected}
            label={`${semester(active.slot)} · ${active.hours} h/week`}
            opened
            withinPortal={false}
            hideDetached={false}
            position={active.cy > 48 ? 'top' : 'bottom'}
            offset={active.cy > 48 ? 12 : 10}
            transitionProps={{ duration: 0 }}
            classNames={{
              tooltip:
                'pointer-events-none flex min-h-[30px] min-w-[172px] items-center justify-center rounded-md bg-[#062f54] text-[11px] text-white dark:bg-[#f1f3f5] dark:text-[#062f54] @min-[570px]:text-[12px]',
            }}
          >
            <span
              className='pointer-events-none absolute'
              style={{
                left: Math.max(86, Math.min(width - 88, active.cx)),
                top: active.cy,
              }}
            />
          </Tooltip>
        )}
      </div>
    </div>
  );
}

export default function WorkloadTimeline({ terms, reports }: SurveyTimeline) {
  const series = useMemo(
    () => workloadSeries({ terms, reports }),
    [terms, reports],
  );
  const { first, last, summary } = series;
  return (
    <div className='@container px-3 py-5 [--band:#def4ee] [--dot:#007466] min-[62em]:px-8 dark:[--band:#193b36] dark:[--dot:#63e6be]'>
      <div className='flex flex-wrap items-center justify-between gap-1'>
        <Title order={2} size='h4'>
          Weekly hours by semester
        </Title>
        <Text c='dimmed' size='sm'>
          {first === last
            ? semester(first)
            : `${semester(first)} to ${semester(last)}`}
        </Text>
      </div>
      <WorkloadChart series={series} reportsAvailable={reports !== null} />
      <dl
        aria-label='Weekly workload summary'
        className='m-0 mt-4 grid grid-cols-6 overflow-hidden rounded-[10px] text-center tabular-nums @min-[680px]:grid-cols-5'
      >
        {summary.map(({ label, value }, index) => (
          <div
            key={label}
            className={`py-3 @min-[680px]:col-span-1 ${index < 2 ? 'col-span-3 bg-(--band)' : 'col-span-2 bg-(--mantine-color-default-hover)'}`}
          >
            <Text component='dt' size='sm' fw={500}>
              {label}
            </Text>
            <dd
              className={`m-0 mt-0.5 text-[1.3125rem] leading-[1.2] font-bold wrap-anywhere min-[48em]:text-[1.5625rem] ${index < 2 ? 'text-(--dot)' : 'text-(--mantine-color-dark-9) dark:text-white'}`}
            >
              {typeof value === 'number'
                ? Number(value.toFixed(4))
                : (value ?? '—')}
              {value !== null && (
                <Text span size='sm' fw={500}>
                  {index === 0 ? ' h/week' : ' h'}
                </Text>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
