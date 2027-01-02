import { Group, Paper, Text, ThemeIcon } from '@mantine/core';
import type { ReactNode } from 'react';

interface HeroStatProps {
  icon: ReactNode;
  value: number | string;
  label: string;
  compact?: boolean;
}

export default function HeroStat({
  icon,
  value,
  label,
  compact,
}: HeroStatProps) {
  return (
    <Paper
      p={compact ? 'md' : 'lg'}
      radius='md'
      className='relative overflow-hidden border border-solid border-white/15 bg-white/10 backdrop-blur-[10px]'
    >
      <Group gap={compact ? 'sm' : 'md'}>
        <ThemeIcon
          size={compact ? 'lg' : 48}
          radius='md'
          variant='light'
          className='bg-white/15 text-white'
          aria-hidden
        >
          {icon}
        </ThemeIcon>
        <div>
          <Text size='xl' fw={700} c='white' lh={1}>
            {typeof value === 'number' ? value.toLocaleString('en-US') : value}
          </Text>
          <Text
            size={compact ? 'xs' : 'sm'}
            c='white'
            fw={500}
            className={compact ? 'uppercase opacity-80' : 'opacity-80'}
          >
            {label}
          </Text>
        </div>
      </Group>
    </Paper>
  );
}
