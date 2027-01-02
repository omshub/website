import type { ReactNode } from 'react';

export function WorkloadPanel({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div
      className="min-w-0 px-[clamp(1rem,4.8vw,1.75rem)] pt-5.5 pb-4 text-[0.875rem] leading-[1.35] text-(--muted) tabular-nums
        [--ink:#003057] [--muted:#476071] [--guide:#d9e4e8] [--figure:#8b5900] [--measure:#b78019] [--sea:#006c70]
        dark:bg-[#142932] dark:[--ink:#eef5fa] dark:[--muted:#becfd7] dark:[--guide:#38505b] dark:[--figure:#ffc95c] dark:[--measure:var(--figure)] dark:[--sea:#74d8d0]
        [--hours:30] has-[[data-scale='60']]:[--hours:60] has-[[data-scale='180']]:[--hours:180]!
        [&_p]:m-0 [&_p]:mt-2.5 [&_p]:leading-[1.45] [&_p]:text-pretty [&_p+p]:mt-1.5"
    >
      <h2 className='m-0 mb-1.5 text-base leading-6 text-(--ink)'>{title}</h2>
      {children}
    </div>
  );
}

export default function WorkloadReading({
  label,
  hours,
  children,
}: {
  label: ReactNode;
  hours: number | string;
  children: ReactNode;
}) {
  const value = Number(hours);
  const unit = value === 1 ? 'hour' : 'hours';
  return (
    <div data-scale={value > 60 ? 180 : value > 30 ? 60 : 30}>
      <div className='flex flex-wrap items-baseline gap-x-1.5'>
        <strong className='text-[0.9375rem] font-semibold text-(--ink)'>
          {label}
        </strong>
        <span className='ml-auto whitespace-nowrap'>
          <b className='text-[clamp(1.5rem,4vw,1.75rem)] leading-[1.1] tracking-[-0.025em] text-(--figure)'>
            {hours}
          </b>{' '}
          <span className='sr-only'>{unit} per week</span>
          <span aria-hidden='true'>h/wk</span>
        </span>
      </div>
      <div>{children}</div>
      <div
        className='relative mt-1.75 h-1.75 rounded-2xl bg-(--guide) after:absolute after:inset-0 after:bg-[linear-gradient(90deg,transparent_calc(100%_-_1px),var(--mantine-color-body)_0)] after:bg-size-[calc(100%/3)_100%]'
        aria-hidden='true'
      >
        <span
          className='block h-full rounded-[inherit] bg-(--measure)'
          style={{ width: `calc(${value} * 100% / var(--hours))` }}
        />
      </div>
    </div>
  );
}
