import { Alert } from '@mantine/core';
import { IconCheck, IconChevronDown } from '@tabler/icons-react';
import { studentTools as tools } from '@/components/studentTools';
import { programs, type Plan, type Progress } from './_lib';
import { catalog } from './storage';
import { PlanButton } from './PlannerControls';

const creditColors = {
  completed: 'bg-st-brand text-st-on-brand',
  planned: 'bg-st-gold',
  remaining: 'bg-st-subtle inset-ring-1 inset-ring-st-line',
};

const disclosure =
  'group border-0 border-b border-solid border-st-line first-of-type:mt-4 first-of-type:border-t [&_p+p]:mt-2';
const summary =
  'min-h-[48px] cursor-pointer touch-manipulation items-center gap-3 py-4 text-[0.9375rem] font-semibold hover:bg-st-subtle max-[38rem]:gap-2 print:min-h-0 print:justify-between print:py-1.5 [&::-webkit-details-marker]:hidden';

function Chevron() {
  return (
    <IconChevronDown
      size={18}
      aria-hidden
      className='text-st-link group-open:rotate-180'
    />
  );
}

export function CreditKey({
  progress,
  credits,
}: {
  progress: Progress;
  credits: number;
}) {
  const parts = [
    {
      label: 'Completed',
      count: progress.completedCredits,
      color: creditColors.completed,
    },
    {
      label: 'Planned',
      count: progress.plannedCredits,
      color: creditColors.planned,
    },
    {
      label: 'Remaining',
      count: progress.remainingCredits,
      color: creditColors.remaining,
    },
  ];
  return (
    <section
      aria-label='Degree progress'
      className='break-inside-avoid text-sm/normal'
    >
      <div className='flex flex-wrap items-center justify-between gap-2 text-st-muted'>
        <h2 className={tools.kicker}>Degree progress</h2>
        <span>
          <strong className='text-st-ink'>{credits}</strong> credits required
        </span>
      </div>
      <div
        className='mt-2.5 mb-2 flex h-2.5 overflow-hidden rounded-2xl print:hidden'
        aria-hidden='true'
      >
        {parts.map(({ label, count, color }) => (
          <span
            key={label}
            className={color}
            style={{ width: `${(100 * count) / credits}%` }}
          />
        ))}
      </div>
      <ul className='flex flex-wrap items-center justify-between gap-2 m-0 list-none p-0'>
        {parts.map(({ label, count, color }) => (
          <li
            className='flex items-center gap-1.5 max-[38rem]:gap-1'
            key={label}
          >
            <span
              aria-hidden='true'
              className={`size-2.5 rounded-[2px] ${color}`}
            />
            {label} <strong className='text-base text-st-ink'>{count}</strong>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Requirements({
  plan,
  progress,
  choose,
}: {
  plan: Plan;
  progress: Progress;
  choose: (courseId: string) => void;
}) {
  const program = programs[plan.program];
  const track = program.tracks.find(({ id }) => id === plan.track);
  const included = new Set(plan.items.map(({ courseId }) => courseId));
  const missing = progress.decisions.filter(
    ({ required, matched }) => matched.length < required,
  );
  return (
    <section
      aria-labelledby='requirements'
      className='mt-6 border-0 border-t border-solid border-st-line py-6'
    >
      <h2 id='requirements' className={tools.sectionTitle} tabIndex={-1}>
        {plan.program === 'cs'
          ? 'Specialization requirements'
          : 'Track requirements'}
      </h2>
      <strong className='mt-4 block text-base text-st-brand'>
        {track?.name}
      </strong>
      <p className='m-0 mt-2 text-sm/normal text-st-muted'>
        {missing.length
          ? `${missing.length} ${missing.length === 1 ? 'group needs' : 'groups need'} courses. Each course counts once.`
          : 'Credit totals alone do not confirm degree eligibility.'}
      </p>
      {progress.warnings.map((text) => (
        <Alert key={text} role='note' color='orange' mt='xs' mb='md'>
          {text}
        </Alert>
      ))}
      {progress.decisions.map(
        ({ id, label, required, options, matched, completed, note }) => (
          <details className={disclosure} key={`${plan.track}-${id}`}>
            <summary
              className={`${summary} grid grid-cols-[minmax(0,1fr)_auto_auto_auto] print:flex`}
            >
              <span>{label}</span>
              <span
                className='flex justify-end gap-[3px] print:hidden'
                aria-hidden='true'
              >
                {Array.from({ length: required }, (_, index) => (
                  <span
                    key={index}
                    className={`grid size-[12px] place-items-center rounded-[2px] max-[38rem]:size-[10px] ${
                      index < completed.length
                        ? creditColors.completed
                        : index < matched.length
                          ? creditColors.planned
                          : creditColors.remaining
                    }`}
                  >
                    {index < completed.length && (
                      <IconCheck size={12} aria-hidden />
                    )}
                  </span>
                ))}
              </span>
              <strong className='text-sm/normal font-semibold'>
                {matched.length} of {required}
              </strong>
              <Chevron />
            </summary>
            <div className='pb-4'>
              <p className='m-0 text-sm/normal text-st-muted'>
                {completed.length} completed,{' '}
                {matched.length - completed.length} planned,{' '}
                {required - matched.length} remaining.
              </p>
              {note && (
                <p className='m-0 text-sm/normal text-st-muted'>{note}</p>
              )}
              <ul className='m-0 mt-3 grid list-none gap-2 p-0 text-sm/normal print:hidden [&_strong]:pr-1.5 [&_strong]:font-bold'>
                {options.map((option) => {
                  const course = catalog[option];
                  const name = (
                    <>
                      <strong>{course.code}</strong> {course.title}
                    </>
                  );
                  return (
                    <li key={option}>
                      {included.has(option) ? (
                        <>
                          {name}{' '}
                          <strong>
                            {completed.includes(option)
                              ? 'Completed'
                              : matched.includes(option)
                                ? 'Planned'
                                : 'Already in plan'}
                          </strong>
                        </>
                      ) : (
                        <PlanButton
                          className='block! w-full px-2! text-left! font-medium!'
                          onClick={() => choose(option)}
                        >
                          {name}
                        </PlanButton>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          </details>
        ),
      )}
      <details className={`${disclosure} pb-2 open:pb-4`}>
        <summary className={`${summary} flex justify-between text-st-link`}>
          Program rules and sources <Chevron />
        </summary>
        {track?.notes.map((note) => (
          <p className='m-0 text-sm/normal text-st-muted' key={note}>
            {note}
          </p>
        ))}
        {program.notes.map((note) => (
          <p className='m-0 text-sm/normal text-st-muted' key={note}>
            {note}
          </p>
        ))}
        <p className='m-0 text-sm/normal text-st-muted'>
          Source: {program.source}
        </p>
      </details>
    </section>
  );
}
