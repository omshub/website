import {
  forwardRef,
  type ComponentPropsWithoutRef,
  type ReactNode,
  type Ref,
} from 'react';
import { ActionIcon, Button, Paper } from '@mantine/core';
import { IconAlertCircle, IconRefresh } from '@tabler/icons-react';

const actionVariants = {
  primary:
    'border-transparent bg-st-brand px-[1.1rem] text-st-on-brand enabled:hover:bg-st-link',
  secondary:
    'flex-none border-st-edge bg-st-surface px-[0.9rem] text-st-ink enabled:hover:bg-st-subtle',
  save: 'mt-3 border-st-edge bg-st-surface px-[0.9rem] text-st-ink enabled:hover:bg-st-subtle aria-pressed:border-st-line aria-pressed:bg-st-subtle',
  remove: 'border-st-line bg-st-subtle px-[0.9rem] text-st-ink',
};

export const CompareAction = forwardRef<
  HTMLButtonElement,
  ComponentPropsWithoutRef<'button'> & {
    variant?: keyof typeof actionVariants | 'icon';
  }
>(function CompareAction({ variant = 'primary', children, ...props }, ref) {
  if (variant === 'icon') {
    return (
      <ActionIcon
        {...props}
        ref={ref}
        type='button'
        variant='subtle'
        size='xl'
        className='touch-manipulation rounded-md text-st-muted enabled:hover:bg-st-subtle enabled:hover:text-st-ink'
      >
        {children}
      </ActionIcon>
    );
  }

  return (
    <Button
      {...props}
      ref={ref}
      type='button'
      variant={variant === 'primary' ? 'filled' : 'default'}
      className={`h-auto min-h-11 min-w-11 max-w-full touch-manipulation rounded-md py-2 leading-[inherit] enabled:active:shadow-[inset_0_0_0_2px_var(--color-st-edge)] disabled:bg-st-subtle disabled:text-st-muted ${actionVariants[variant]}`}
      classNames={{ label: 'gap-[0.45rem] whitespace-normal' }}
    >
      {children}
    </Button>
  );
});

export function ComparePanel({
  titleId,
  title,
  headingRef,
  aside,
  children,
  ...props
}: ComponentPropsWithoutRef<'section'> & {
  titleId: string;
  title: string;
  headingRef?: Ref<HTMLHeadingElement>;
  aside?: ReactNode;
}) {
  return (
    <Paper
      component='section'
      {...props}
      aria-labelledby={titleId}
      className='min-w-0 rounded-lg border border-t-3 border-solid border-st-line border-t-st-brand bg-st-surface p-4 md:px-6 md:py-5 [&>p:not([role])]:mt-2'
    >
      <div className='flex flex-wrap items-center justify-between gap-x-4 gap-y-2'>
        <h2
          id={titleId}
          ref={headingRef}
          tabIndex={headingRef ? -1 : undefined}
          className='m-0 text-[clamp(1.125rem,1.05rem+0.35vw,1.3rem)] leading-tight font-[650] tracking-[-0.01em] text-balance text-st-ink'
        >
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </Paper>
  );
}

export function CompareNote(props: ComponentPropsWithoutRef<'p'>) {
  return (
    <p
      {...props}
      className='m-0 max-w-[75ch] text-[0.875rem] leading-[1.55] text-pretty text-st-muted'
    />
  );
}

export function CompareBadge({
  course = false,
  ...props
}: ComponentPropsWithoutRef<'span'> & { course?: boolean }) {
  return (
    <span
      {...props}
      className={`inline-flex items-center rounded-full border border-solid px-[0.55rem] py-[0.15rem] text-[0.75rem] leading-[1.3] font-[650] whitespace-nowrap ${
        course
          ? 'border-transparent bg-st-brand text-st-on-brand'
          : 'border-st-line bg-st-subtle text-st-ink'
      }`}
    />
  );
}

export function CompareNotice({
  title,
  children,
  retry,
  warning = false,
  ...props
}: ComponentPropsWithoutRef<'div'> & {
  retry?: { label: string; onClick: () => void };
  warning?: boolean;
}) {
  return (
    <div
      role='status'
      {...props}
      className={`grid grid-cols-[auto_minmax(0,1fr)] items-start gap-2 rounded-sm border-0 border-l-4 border-solid bg-st-subtle px-4 py-3 text-[0.875rem] leading-normal text-st-ink ${
        warning ? 'border-st-gold' : 'border-(--stat-color-red)'
      }`}
    >
      <IconAlertCircle className='mt-[0.15rem]' size={18} aria-hidden />
      <div>
        {title && <strong className='mb-1 block'>{title}</strong>}
        {children}
        {retry && (
          <div className='mt-2'>
            <CompareAction onClick={retry.onClick}>
              <IconRefresh size={16} aria-hidden />
              {retry.label}
            </CompareAction>
          </div>
        )}
      </div>
    </div>
  );
}
