import { Paper, Stack, Text, ThemeIcon, Title } from '@mantine/core';
import type { ReactNode } from 'react';

interface PageStateProps {
  icon: ReactNode;
  title: string;
  description: string;
  order: 2 | 3;
  children?: ReactNode;
}

export default function PageState({
  icon,
  title,
  description,
  order,
  children,
}: PageStateProps) {
  return (
    <Paper p='xl' radius='lg' withBorder ta='center'>
      <Stack align='center' gap='md'>
        <ThemeIcon
          size={60}
          radius='xl'
          variant='light'
          color='gray'
          aria-hidden
        >
          {icon}
        </ThemeIcon>
        <Title order={order} size='h3' style={{ textWrap: 'balance' }}>
          {title}
        </Title>
        <Text c='dimmed' maw={440} style={{ overflowWrap: 'anywhere' }}>
          {description}
        </Text>
        {children}
      </Stack>
    </Paper>
  );
}
