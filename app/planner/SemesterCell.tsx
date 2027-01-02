import { UnstyledButton } from '@mantine/core';
import {
  IconArrowDownRight,
  IconCheck,
  IconLeaf,
  IconMoon,
  IconPlant2,
  IconPlus,
  IconSun,
} from '@tabler/icons-react';
import { getTermLabel } from '../schedule/_lib/semesters';
import { isOff, type Study } from './_lib/study';
import { studyLoad, type Workloads } from './_lib/workload';
import type { Semester } from './PlanCost';
import { PlanLabel, plannerSeasons, PlanSelect } from './PlannerControls';
import { catalog } from './storage';

const seasonIcons = [IconPlant2, IconSun, IconLeaf];
export const seasonHeaders = plannerSeasons.map(({ name, theme }, index) => ({
  label: name,
  icon: seasonIcons[index],
  theme,
}));

const cellEdge =
  'border-0 border-l border-solid border-st-line max-[38rem]:nth-2:border-l-0';
const cellButton =
  'inline-flex min-h-12 min-w-0 max-w-full cursor-pointer touch-manipulation items-center justify-center gap-2 rounded-none border-0 bg-transparent py-2.5 [font-family:inherit] text-sm/[1.35] text-st-muted hover:bg-st-subtle hover:inset-ring-2 hover:inset-ring-st-link focus-visible:outline-3 focus-visible:-outline-offset-3! focus-visible:outline-st-focus active:inset-ring-2 active:inset-ring-st-edge max-md:text-[0.8125rem]';
const detail =
  'block text-[0.8125rem] font-[450] text-st-muted max-[38rem]:text-[0.75rem]';
const hourBadge =
  'max-w-[min(100%,6rem)] flex-none rounded-sm bg-st-subtle px-1.5 py-0.5 text-center text-[0.75rem] font-semibold text-st-brand';

type CourseProps = {
  semester: Semester;
  workloads: Workloads;
  target: number;
  detailed: boolean;
};

function Courses({ semester, workloads, target, detailed }: CourseProps) {
  const { items } = semester;
  const { hours, known, missing, label } = studyLoad(items, workloads);
  const over = hours !== null && hours > target;
  return (
    <span
      className='flex w-full items-center gap-2.5 font-[650] text-st-ink data-[detailed=true]:grid max-[65rem]:flex-wrap max-md:gap-1 max-[38rem]:justify-start'
      data-detailed={detailed}
    >
      <span className='grid min-w-0 flex-1 gap-0.5 max-[65rem]:basis-full max-[38rem]:gap-1.5 max-[38rem]:text-[0.75rem]'>
        {items.map(({ courseId, completed }) => {
          const course = catalog[courseId];
          const average = workloads[courseId];
          return (
            <span key={courseId}>
              <span className='flex items-center justify-between gap-1.5 max-[65rem]:flex-wrap max-md:gap-0.5 max-[38rem]:grid max-[38rem]:justify-items-start'>
                <span>
                  {completed && <IconCheck size={15} aria-label='Completed' />}
                  <span className={detailed ? undefined : 'max-[38rem]:hidden'}>
                    {course.title}
                  </span>
                  {!detailed && (
                    <span
                      className='hidden max-[38rem]:inline'
                      title={course.title}
                    >
                      {course.code}
                    </span>
                  )}
                </span>
                <span
                  className={
                    !detailed && items.length > 1
                      ? `${hourBadge} bg-transparent! p-0! max-[38rem]:hidden`
                      : hourBadge
                  }
                >
                  {average == null
                    ? 'Hours unknown'
                    : `${Math.round(average * 10) / 10}h`}
                </span>
              </span>
              {detailed && (
                <span className={detail}>
                  {course.code} · {course.credits} credits
                  {completed && ' · Completed'}
                </span>
              )}
            </span>
          );
        })}
      </span>
      {detailed ? (
        <span
          className={`${detail} data-[over=true]:font-semibold data-[over=true]:text-[light-dark(#994713,#ffc487)]`}
          data-over={over}
        >
          {known > 0 && hours !== null && (
            <span
              className='mt-0.5 mb-1.5 block h-1.5 rounded-lg bg-st-subtle'
              aria-hidden='true'
            >
              <span
                className={`block h-full rounded-[inherit] ${over ? 'bg-current' : 'bg-st-link'}`}
                style={{ width: `${Math.min(100, (hours / target) * 100)}%` }}
              />
            </span>
          )}
          {label} · {target} h target
          {over && ` · ${Math.round((hours - target) * 10) / 10} h over target`}
        </span>
      ) : items.length > 1 ? (
        <span className={hourBadge}>
          {hours === null
            ? 'Overlap · no total'
            : missing
              ? label
              : `${hours}h total`}
        </span>
      ) : null}
    </span>
  );
}

export type CellAction =
  | { kind: 'view'; edit?: (term: string, button: HTMLButtonElement) => void }
  | { kind: 'loads'; setCount: (term: string, value: number) => void }
  | { kind: 'breaks'; toggle: (term: string) => void };

export default function SemesterCell({
  term,
  season,
  study,
  semester,
  workloads,
  target,
  detailed,
  forecast,
  excess,
  action,
  jump,
  drop,
}: Omit<CourseProps, 'semester'> & {
  term: string;
  season: (typeof seasonHeaders)[number];
  study: Study;
  semester?: Semester;
  forecast?: number;
  excess: number;
  action: CellAction;
  jump: (term: string) => void;
  drop?: string;
}) {
  const label = getTermLabel(term);
  const { start, targets, pace } = study;
  const items = semester?.items ?? [];
  const done = items.filter((item) => item.completed).length;
  const planned = items.length - done;
  const off = isOff(study, term);
  const placed = [done && `${done} done`, planned && `${planned} planned`]
    .filter(Boolean)
    .join(' · ');
  const unfilled = forecast ? `${forecast} to place` : '';
  const status =
    placed ||
    unfilled ||
    (off ? 'Off' : term < start ? 'Before start' : 'Open');
  const custom = targets?.[term];
  const load =
    custom || excess > 0
      ? `${custom && (off || done) ? 'Saved' : 'Goal'} ${custom ?? pace}`
      : '';
  const over = excess > 0 ? `Over by ${excess}` : '';
  const summary = [status, placed && unfilled, load, over]
    .filter(Boolean)
    .join(', ');
  const heading = (
    <span className='hidden items-center gap-0.5 text-xs/normal font-[550] max-[38rem]:flex'>
      <season.icon
        className='flex-none text-(color:--season) max-[23rem]:hidden'
        size={14}
        aria-hidden
      />{' '}
      {season.label}
    </span>
  );
  if (action.kind === 'loads' && !off && !done) {
    return (
      <PlanLabel
        className={`${cellEdge} ${season.theme} content-start p-2 text-center text-[0.8125rem]! font-normal! print:hidden`}
      >
        {heading}
        <PlanSelect
          className='w-full px-1 text-center text-base font-[550] focus-visible:outline-3 focus-visible:-outline-offset-3! focus-visible:outline-st-focus'
          aria-label={`Course count for ${label}`}
          aria-describedby={`load-${term}`}
          value={custom ?? ''}
          onChange={(event) =>
            action.setCount(term, Number(event.currentTarget.value))
          }
        >
          <option value=''>Auto</option>
          <option value='1'>1</option>
          <option value='2'>2</option>
          <option value='3'>3</option>
        </PlanSelect>
        <span id={`load-${term}`}>
          {status}
          {placed && unfilled && ` · ${unfilled}`}
          {over && ` · ${over}`}
        </span>
      </PlanLabel>
    );
  }

  const edit = action.kind === 'view' && action.edit;
  const toggle = action.kind === 'breaks' && !semester && action.toggle;
  const intent = toggle
    ? off
      ? 'Reopen'
      : 'Take off'
    : action.kind === 'breaks'
      ? 'View courses to move in'
      : 'View';
  const background = drop
    ? plannerSeasons.find(({ name }) => name === season.label)?.tint
    : off
      ? 'bg-[color-mix(in_srgb,var(--color-st-subtle)_32%,var(--color-st-surface))] bg-[repeating-linear-gradient(135deg,transparent_0_12px,color-mix(in_srgb,var(--color-st-line)_18%,transparent)_12px_13px)]'
      : '';
  return (
    <div
      className={`${cellEdge} ${season.theme} ${background} relative flex min-h-15 min-w-0 wrap-anywhere data-drop-target:inset-ring-2 data-drop-target:inset-ring-st-link print:hidden`}
      data-state={off ? 'off' : semester ? 'occupied' : 'open'}
      data-open-term={!off && !semester ? term : undefined}
      data-drop-target={drop ? true : undefined}
    >
      <UnstyledButton
        unstyled
        type='button'
        className={`${cellButton} flex-1 pr-1 pl-3.5 text-left font-medium only:pr-3.5 max-md:pl-2 max-[38rem]:min-h-21 max-[38rem]:flex-col max-[38rem]:items-stretch max-[38rem]:justify-start max-[38rem]:px-1.5 max-[38rem]:pt-2 max-[38rem]:pb-3 max-[38rem]:text-[0.75rem] max-[38rem]:only:pr-1.5`}
        aria-label={edit ? `Edit ${label}` : `${intent} ${label}: ${summary}`}
        aria-haspopup={edit ? 'dialog' : undefined}
        aria-describedby={edit ? `details-${term}` : undefined}
        onClick={(event) => {
          if (edit) edit(term, event.currentTarget);
          else if (toggle) toggle(term);
          else jump(term);
        }}
      >
        {heading}
        <span
          className='flex w-full flex-wrap items-center justify-center gap-1.5 max-[38rem]:justify-start [&_svg]:mr-0.5 [&_svg]:flex-none [&_svg]:align-middle max-[38rem]:[&_svg[aria-hidden]]:hidden'
          id={`details-${term}`}
        >
          {drop ? (
            `Drop · ${drop}`
          ) : semester ? (
            <Courses {...{ semester, workloads, target, detailed }} />
          ) : off ? (
            <span className='only:flex only:items-center only:gap-1.5'>
              <IconMoon size={16} aria-hidden /> Off
            </span>
          ) : term < start ? (
            'Before start'
          ) : (
            <span
              className='flex min-h-8.5 w-full flex-wrap items-center justify-center rounded-md border border-dashed border-st-edge text-st-link only:gap-1.5 data-forecast:border-st-line data-forecast:bg-st-subtle/50 data-forecast:text-st-muted max-[38rem]:only:gap-0'
              data-forecast={forecast}
            >
              <IconPlus size={15} aria-hidden /> {unfilled || 'Open'}
            </span>
          )}
          {semester && unfilled && <span>{unfilled}</span>}
          {load && <strong className='text-st-brand'>{load}</strong>}
          {over && <span>{over}</span>}
        </span>
      </UnstyledButton>
      {edit && (
        <UnstyledButton
          unstyled
          type='button'
          className={`${cellButton} w-7.5 flex-none px-0 font-semibold max-[38rem]:absolute max-[38rem]:top-0 max-[38rem]:right-0 max-[38rem]:min-h-8 max-[38rem]:w-6.5 max-[38rem]:py-0`}
          aria-label={`View ${label}: ${summary}`}
          title={`View ${label} in the course editor`}
          onClick={() => jump(term)}
        >
          <IconArrowDownRight size={16} aria-hidden />
          <span className='sr-only'>{summary}</span>
        </UnstyledButton>
      )}
    </div>
  );
}
