'use client';

import { useId, useMemo, useState, type KeyboardEvent } from 'react';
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
  const { semesters } = series;
  const { height, left, right, x, y, step, radius, dots, labels, years } =
    useMemo(() => workloadPlot(series, width), [series, width]);
  const [selected, select] = useState<number | null>(null);
  const active = selected === null ? undefined : semesters[selected];
  const activeX = active && x(active.slot);
  const placement =
    activeX === undefined || width < 420
      ? 'top'
      : activeX < width / 2
        ? 'right'
        : 'left';

  function navigate(event: KeyboardEvent<SVGSVGElement>) {
    switch (event.key) {
      case 'ArrowLeft':
      case 'ArrowDown':
        select(((selected ?? 0) + semesters.length - 1) % semesters.length);
        break;
      case 'ArrowRight':
      case 'ArrowUp':
        select(((selected ?? -1) + 1) % semesters.length);
        break;
      case 'Home':
        select(0);
        break;
      case 'End':
        select(semesters.length - 1);
        break;
      case 'Escape':
        select(null);
        break;
      default:
        return;
    }
    event.preventDefault();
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
        aria-label='Weekly hours by semester. Use arrow keys to compare semester averages and medians.'
        aria-describedby={`${description} ${tooltip}`}
        onKeyDown={navigate}
        onBlur={() => select(null)}
        onPointerCancel={() => select(null)}
        onPointerDown={() => select(null)}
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
        {active && (
          <line
            x1={activeX}
            x2={activeX}
            y2={y(0)}
            className='stroke-(--dot) opacity-60'
            strokeDasharray='3 3'
          />
        )}
        <g
          className='fill-(--dot) stroke-white dark:stroke-[#1a1b1e]'
          strokeWidth={0.5}
        >
          {dots.map(({ slot, cx, cy }, index) => (
            <circle
              key={index}
              cx={cx}
              cy={cy}
              r={active?.slot === slot ? radius + 0.5 : radius}
              fillOpacity={!active ? 0.85 : active.slot === slot ? 1 : 0.45}
            />
          ))}
        </g>
        {labels.map(({ slot, text, position }) => (
          <text key={slot} x={position} y={17} fontWeight={600}>
            {text}
          </text>
        ))}
        {semesters.map(({ slot }, index) => (
          <rect
            key={slot}
            x={x(slot) - step / 2}
            width={step}
            height={height}
            fill='transparent'
            className='cursor-crosshair'
            onPointerEnter={() => select(index)}
            onPointerDown={(event) => {
              event.stopPropagation();
              select(index);
            }}
            onPointerLeave={(event) => {
              if (event.pointerType !== 'touch') select(null);
            }}
          />
        ))}
      </svg>
      <div id={tooltip} aria-live='polite' aria-atomic='true'>
        {selected !== null && (
          <span className='sr-only'>
            Semester {selected + 1} of {semesters.length}.
          </span>
        )}
        {active && (
          <Tooltip
            key={selected}
            label={
              <span className='block tabular-nums'>
                <strong className='mb-1 block'>{semester(active.slot)}</strong>
                <span className='flex justify-between gap-5'>
                  Average <strong>{active.average.toFixed(1)} h/week</strong>
                </span>
                <span className='flex justify-between gap-5'>
                  Median <strong>{active.median.toFixed(1)} h/week</strong>
                </span>
              </span>
            }
            opened
            withinPortal={false}
            hideDetached={false}
            position={placement}
            offset={16}
            transitionProps={{ duration: 0 }}
            classNames={{
              tooltip:
                'pointer-events-none min-w-[180px] rounded-lg bg-[#062f54] px-3 py-2 text-xs leading-5 text-white shadow-md dark:bg-[#f1f3f5] dark:text-[#062f54] @min-[570px]:text-sm',
            }}
          >
            <span
              className='pointer-events-none absolute'
              style={{
                left: activeX,
                top: Math.max(
                  placement === 'top' ? 98 : 48,
                  y(active.median) - 35,
                ),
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
