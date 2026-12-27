'use client';

import dynamic from 'next/dynamic';
import { Container, Skeleton, Stack } from '@mantine/core';
import { TCourseStats } from '@/lib/types';

const ScheduleContent = dynamic(() => import('./ScheduleContent'), {
  ssr: false,
  loading: () => (
    <Container size="xl" py="xl">
      <Stack gap="md">
        <Skeleton height={200} radius="lg" />
        <Skeleton height={60} radius="md" />
        <Skeleton height={400} radius="lg" />
      </Stack>
    </Container>
  ),
});

interface LazyScheduleContentProps {
  courseStats?: TCourseStats;
}

export default function LazyScheduleContent({ courseStats }: LazyScheduleContentProps) {
  return <ScheduleContent courseStats={courseStats} />;
}
