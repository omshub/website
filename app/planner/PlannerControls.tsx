import { ActionIcon, Button, NativeSelect } from '@mantine/core';
import { IconGripVertical } from '@tabler/icons-react';
import type { ComponentProps } from 'react';
import { studentTools as tools } from '@/components/studentTools';

export const plannerSeasons = [
  {
    code: '02',
    name: 'Spring',
    starts: 'January',
    theme: '[--season:var(--stat-color-teal)]',
    tint: 'bg-(--mantine-color-olympicTeal-light)',
  },
  {
    code: '05',
    name: 'Summer',
    starts: 'May',
    theme: '[--season:var(--stat-color-yellow)]',
    tint: 'bg-(--mantine-color-buzzGold-light)',
  },
  {
    code: '08',
    name: 'Fall',
    starts: 'August',
    theme: '[--season:var(--color-st-link)]',
    tint: 'bg-(--mantine-color-boldBlue-light)',
  },
];

export const plannerModal = {
  root: 'print:hidden',
  content: `${tools.scope} [&_button]:scroll-mt-[5.5rem]`,
  title: tools.sectionTitle,
  header: 'mb-2 border-0 border-b border-solid border-st-line bg-st-canvas',
  close:
    'min-h-11 min-w-11 bg-transparent text-st-ink hover:bg-st-subtle hover:text-st-brand',
};

export const actions = 'flex flex-wrap items-center gap-2 print:hidden';
export const feedback =
  'm-0 text-sm/normal text-st-muted not-empty:mt-3 not-empty:font-semibold not-empty:text-st-brand print:hidden';
export const printOnly =
  'm-0 mb-4 hidden text-[12pt] font-semibold print:block';

export function PlanLabel({
  className = '',
  ...props
}: ComponentProps<'label'>) {
  return (
    <label
      className={`grid min-w-0 gap-1 text-sm/normal font-medium text-st-ink ${className}`}
      {...props}
    />
  );
}

export function PlanSelect({
  className = 'w-full text-base font-[550]',
  'aria-describedby': describedBy,
  ...props
}: Omit<ComponentProps<'select'>, 'size'>) {
  return (
    <NativeSelect
      size='md'
      radius='md'
      rightSectionWidth={26}
      attributes={{ input: { 'aria-describedby': describedBy } }}
      classNames={{
        root: 'min-w-0',
        input: `min-h-12 touch-manipulation ${className}`,
      }}
      {...props}
    />
  );
}

export function PlanButton({
  primary,
  className = '',
  ...props
}: ComponentProps<'button'> & { primary?: boolean }) {
  const tone = primary
    ? ''
    : 'text-st-link aria-pressed:border-st-brand aria-pressed:bg-st-subtle aria-pressed:text-st-brand enabled:hover:bg-st-subtle';
  return (
    <Button
      variant={primary ? 'filled' : 'subtle'}
      radius='md'
      className={`h-auto min-h-12 min-w-12 max-w-full touch-manipulation px-2.5 py-2 font-semibold print:hidden ${tone} ${className}`}
      classNames={{ label: 'gap-2 leading-normal whitespace-normal' }}
      {...props}
    />
  );
}

export function DragHandle({
  iconSize = 18,
  className = '',
  ...props
}: ComponentProps<'button'> & { iconSize?: number }) {
  return (
    <ActionIcon
      variant='subtle'
      radius='md'
      size={40}
      className={`min-h-11 cursor-grab touch-none self-start text-st-muted active:cursor-grabbing md:self-center ${className}`}
      {...props}
    >
      <IconGripVertical aria-hidden size={iconSize} />
    </ActionIcon>
  );
}
