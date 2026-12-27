'use client';

import dynamic from 'next/dynamic';
import { Container, Skeleton } from '@mantine/core';
import type { CoursesTableProps } from './courseTableRows';

const CoursesTable = dynamic(() => import('./CoursesTable'), {
  ssr: false,
  loading: () => (
    <Container size="xl" py="xl">
      <Skeleton height={32} width={200} mb="md" />
      <Skeleton height={400} radius="lg" />
    </Container>
  ),
});

export default function LazyCoursesTable({ rows }: CoursesTableProps) {
  return <CoursesTable rows={rows} />;
}
