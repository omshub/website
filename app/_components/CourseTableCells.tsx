import {
  Badge,
  Box,
  Button,
  Group,
  Paper,
  Progress,
  Table,
  Text,
  Tooltip,
} from '@mantine/core';
import {
  IconChevronDown,
  IconChevronUp,
  IconSelector,
  IconStar,
} from '@tabler/icons-react';
import type { ReactNode } from 'react';

export const courseLinkClass =
  'text-(color:--mantine-color-boldBlue-5)! dark:text-(color:--mantine-color-boldBlue-3)!';
export const tableHeadClass =
  'border-0 border-b-2 border-solid border-(--mantine-color-techGold-5) bg-(--mantine-color-navy-5)';

export function TableFrame({ children }: { children: ReactNode }) {
  return (
    <Paper radius='lg' withBorder className='overflow-hidden'>
      {children}
    </Paper>
  );
}

interface HeaderProps {
  children: string;
  grid?: boolean;
  ta?: 'left' | 'center';
  sorted?: boolean;
  reversed?: boolean;
  onSort?: () => void;
}

export function TableHeader({
  children,
  grid,
  ta = 'left',
  sorted,
  reversed,
  onSort,
}: HeaderProps) {
  const direction = sorted
    ? reversed
      ? 'descending'
      : 'ascending'
    : undefined;
  const Icon = sorted
    ? reversed
      ? IconChevronDown
      : IconChevronUp
    : IconSelector;
  const label = (
    <Text component='span' fw={600} size='sm' c='white'>
      {children}
    </Text>
  );
  const alignment =
    ta === 'center' ? 'justify-center text-center' : 'justify-start text-left';
  const cell = `h-[72px] rounded-none bg-(--mantine-color-navy-5) p-(--mantine-spacing-sm) text-white ${alignment}`;
  const content = onSort ? (
    <Button
      variant='transparent'
      fullWidth
      justify={ta === 'center' ? 'center' : 'flex-start'}
      onClick={onSort}
      className='min-h-[44px] overflow-visible border-0 px-0 text-white'
      classNames={{ label: 'gap-1 overflow-visible' }}
    >
      {label}
      <Icon size={14} stroke={1.5} aria-hidden className='shrink-0' />
    </Button>
  ) : (
    label
  );
  return grid ? (
    <Box
      role='columnheader'
      aria-sort={direction}
      className={`${cell} flex items-center ${ta === 'center' ? 'px-0.5' : ''}`}
    >
      {content}
    </Box>
  ) : (
    <Table.Th scope='col' aria-sort={direction} className={cell}>
      {content}
    </Table.Th>
  );
}

type Metric = number | null | undefined;

export function compareMetric(
  left: Metric,
  right: Metric,
  descending: boolean,
) {
  if (left == null) return right == null ? 0 : 1;
  if (right == null) return -1;
  return descending ? right - left : left - right;
}

export function Difficulty({ value }: { value: Metric }) {
  if (value == null)
    return (
      <Text size='sm' c='dimmed'>
        —
      </Text>
    );
  const [label, tone] =
    value >= 4
      ? ['Hard', 'bg-[#FDE8E4] text-[#9E2A20]']
      : value >= 2.5
        ? ['Medium', 'bg-[#FEF3E2] text-[#8B5A00]']
        : ['Easy', 'bg-[#E8F5E9] text-[#256029]'];
  return (
    <Tooltip label={`${value.toFixed(1)} / 5`}>
      <Badge size='sm' variant='filled' className={tone}>
        {label}
      </Badge>
    </Tooltip>
  );
}

export function Workload({ value }: { value: Metric }) {
  if (value == null)
    return (
      <Text size='sm' c='dimmed'>
        —
      </Text>
    );
  const [color, progress] =
    value >= 20
      ? ['text-(color:--stat-color-red)', 'red']
      : value >= 12
        ? ['text-(color:--stat-color-yellow)', 'yellow']
        : ['text-(color:--stat-color-teal)', 'teal'];
  return (
    <Tooltip label={`${value.toFixed(1)} hours per week`}>
      <Box w={65}>
        <Text
          size='xs'
          fw={600}
          ta='center'
          mb={2}
          className={`tabular-nums ${color}`}
        >
          {Math.round(value)}h/wk
        </Text>
        <Progress
          value={Math.min((value / 30) * 100, 100)}
          size='xs'
          color={progress}
          radius='xl'
          aria-label={`Workload: ${Math.round(value)} hours per week`}
        />
      </Box>
    </Tooltip>
  );
}

export function Rating({ value }: { value: Metric }) {
  if (value == null)
    return (
      <Text size='sm' c='dimmed'>
        —
      </Text>
    );
  const color =
    value >= 4
      ? 'text-(color:--stat-color-green)'
      : value >= 3
        ? 'text-(color:--stat-color-teal)'
        : 'text-(color:--stat-color-red)';
  return (
    <Group gap={4} justify='center' wrap='nowrap'>
      <IconStar size={14} aria-hidden className={`fill-current ${color}`} />
      <Text size='sm' fw={600} className={`tabular-nums ${color}`}>
        {value.toFixed(1)}
      </Text>
    </Group>
  );
}
