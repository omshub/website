import { UnstyledButton } from '@mantine/core';
import { IconGripVertical } from '@tabler/icons-react';
import type { ComponentProps } from 'react';
import { studentTools as tools } from '@/components/studentTools';

export const plannerSeasons = [
  {
    code: '02',
    name: 'Spring',
    starts: 'January',
    theme: '[--season:light-dark(#12634b,#9ee5c5)]',
    tint: 'bg-[light-dark(#e1f1ea,#173e3b)]',
  },
  {
    code: '05',
    name: 'Summer',
    starts: 'May',
    theme: '[--season:light-dark(#864e05,#ffcf76)]',
    tint: 'bg-[light-dark(#fff0cd,#46361e)]',
  },
  {
    code: '08',
    name: 'Fall',
    starts: 'August',
    theme: '[--season:light-dark(#9b4226,#ffb298)]',
    tint: 'bg-[light-dark(#fbe6dd,#482d29)]',
  },
];

export const plannerModal = {
  root: 'print:hidden',
  content: `${tools.scope} [&_button]:scroll-mt-[5.5rem]`,
  title: 'font-st-serif text-[1.625rem] leading-[1.2] font-normal',
  header: 'mb-2 border-0 border-b border-solid border-st-line bg-st-canvas',
  close:
    'min-h-11 min-w-11 bg-transparent text-st-ink hover:bg-st-subtle hover:text-st-brand',
};

export const actions = 'flex flex-wrap items-center gap-2 print:hidden';
export const notice = 'mb-4 rounded-lg bg-st-subtle p-4 text-st-ink';
export const feedback =
  'm-0 text-sm/normal text-st-muted not-empty:mt-3 not-empty:font-semibold not-empty:text-st-brand print:hidden';
export const printOnly =
  'm-0 mb-4 hidden text-[12pt] font-semibold print:block';

export const field =
  'min-h-[48px] min-w-0 max-w-full rounded-md border border-solid border-st-edge bg-st-surface py-2 text-st-ink [font-family:inherit] leading-[inherit]';

export function PlanLabel({
  className = '',
  ...props
}: ComponentProps<'label'>) {
  return (
    <label
      className={`grid min-w-0 gap-1 text-sm/normal font-[550] text-st-muted ${className}`}
      {...props}
    />
  );
}

export function PlanSelect({
  className = 'w-full px-3 text-base font-[550]',
  ...props
}: ComponentProps<'select'>) {
  return (
    <select
      className={`${field} block cursor-pointer touch-manipulation ${className}`}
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
    ? 'bg-st-brand text-st-on-brand enabled:hover:bg-st-link'
    : 'bg-transparent text-st-link aria-pressed:border-st-brand aria-pressed:bg-st-subtle aria-pressed:text-st-brand enabled:hover:bg-st-subtle';
  return (
    <UnstyledButton
      unstyled
      type='button'
      className={`inline-flex min-h-[48px] min-w-[48px] max-w-full cursor-pointer touch-manipulation items-center justify-center gap-2 rounded-md border border-solid border-transparent px-2.5 py-2 text-center [font-family:inherit] text-sm/normal font-semibold enabled:active:inset-ring-2 enabled:active:inset-ring-st-edge disabled:cursor-not-allowed disabled:bg-st-subtle disabled:text-st-muted print:hidden ${tone} ${className}`}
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
    <UnstyledButton
      unstyled
      type='button'
      className={`inline-flex min-h-11 min-w-10 cursor-grab touch-none items-center justify-center self-start rounded-md border border-solid border-transparent bg-transparent p-0 text-st-muted select-none hover:bg-st-subtle active:cursor-grabbing active:inset-ring-2 active:inset-ring-st-edge md:self-center ${className}`}
      {...props}
    >
      <IconGripVertical aria-hidden size={iconSize} />
    </UnstyledButton>
  );
}
