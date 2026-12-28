import {
  Badge,
  Box,
  Group,
  Progress,
  Table,
  Text,
  Tooltip,
  UnstyledButton,
} from '@mantine/core';
import {
  IconChevronDown,
  IconChevronUp,
  IconSelector,
  IconStar,
} from '@tabler/icons-react';
import { CSS_STAT_COLORS } from '@/lib/theme';
import { getSharedTableHeaderCellStyle } from './tableStyles';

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
  const content = onSort ? (
    <UnstyledButton
      onClick={onSort}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: ta === 'center' ? 'center' : 'flex-start',
        width: '100%',
        minHeight: 44,
        gap: 4,
        color: 'white',
      }}
    >
      {label}
      <Icon size={14} stroke={1.5} aria-hidden style={{ flexShrink: 0 }} />
    </UnstyledButton>
  ) : (
    label
  );
  return grid ? (
    <Box
      role='columnheader'
      aria-sort={direction}
      style={getSharedTableHeaderCellStyle(ta, {
        display: 'flex',
        alignItems: 'center',
        justifyContent: ta === 'center' ? 'center' : 'flex-start',
        paddingInline: ta === 'center' ? 2 : 'var(--mantine-spacing-sm)',
      })}
    >
      {content}
    </Box>
  ) : (
    <Table.Th
      scope='col'
      aria-sort={direction}
      style={getSharedTableHeaderCellStyle(ta)}
    >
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
  const [label, backgroundColor, color] =
    value >= 4
      ? ['Hard', '#FDE8E4', '#9E2A20']
      : value >= 2.5
        ? ['Medium', '#FEF3E2', '#8B5A00']
        : ['Easy', '#E8F5E9', '#256029'];
  return (
    <Tooltip label={`${value.toFixed(1)} / 5`}>
      <Badge size='sm' variant='filled' style={{ backgroundColor, color }}>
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
      ? [CSS_STAT_COLORS.orange, 'red']
      : value >= 12
        ? [CSS_STAT_COLORS.gold, 'yellow']
        : [CSS_STAT_COLORS.teal, 'teal'];
  return (
    <Tooltip label={`${value.toFixed(1)} hours per week`}>
      <Box w={65}>
        <Text
          size='xs'
          fw={600}
          ta='center'
          mb={2}
          style={{ color, fontVariantNumeric: 'tabular-nums' }}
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
      ? CSS_STAT_COLORS.lime
      : value >= 3
        ? CSS_STAT_COLORS.teal
        : CSS_STAT_COLORS.orange;
  return (
    <Group gap={4} justify='center' wrap='nowrap'>
      <IconStar size={14} aria-hidden style={{ color, fill: color }} />
      <Text
        size='sm'
        fw={600}
        style={{ color, fontVariantNumeric: 'tabular-nums' }}
      >
        {value.toFixed(1)}
      </Text>
    </Group>
  );
}
