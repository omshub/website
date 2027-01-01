'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import {
  Button,
  Container,
  Table,
  Badge,
  Anchor,
  Center,
  Text,
  Box,
  Stack,
  Group,
  Title,
  Tooltip,
} from '@mantine/core';
import { IconExternalLink, IconTrash } from '@tabler/icons-react';
import { useLocalStorage } from '@mantine/hooks';
import {
  compareMetric,
  courseLinkClass,
  Difficulty,
  Rating,
  TableFrame,
  TableHeader,
  tableHeadClass,
  Workload,
} from './CourseTableCells';
import type { CoursesTableProps } from './courseTableRows';

type SortField =
  'name' | 'courseId' | 'difficulty' | 'workload' | 'overall' | 'reviews';

const COURSES_TABLE_SETTINGS_STORAGE_KEY = 'omshub:courses-table:settings';

const DEFAULT_TABLE_SETTINGS: {
  sortBy: SortField;
  reverseSortDirection: boolean;
} = {
  sortBy: 'name',
  reverseSortDirection: false,
};

export default function CoursesTable({ rows }: CoursesTableProps) {
  const [tableSettings, setTableSettings, clearSavedTableSettings] =
    useLocalStorage({
      key: COURSES_TABLE_SETTINGS_STORAGE_KEY,
      defaultValue: DEFAULT_TABLE_SETTINGS,
    });
  const { sortBy, reverseSortDirection } = tableSettings;

  const sortedCourses = useMemo(() => {
    return [...rows].sort((a, b) => {
      switch (sortBy) {
        case 'difficulty':
          return compareMetric(
            a.avgDifficulty,
            b.avgDifficulty,
            reverseSortDirection,
          );
        case 'workload':
          return compareMetric(
            a.avgWorkload,
            b.avgWorkload,
            reverseSortDirection,
          );
        case 'overall':
          return compareMetric(
            a.avgOverall,
            b.avgOverall,
            reverseSortDirection,
          );
        case 'reviews':
          return compareMetric(
            a.numReviews,
            b.numReviews,
            reverseSortDirection,
          );
        case 'courseId':
          return reverseSortDirection
            ? b.courseId.localeCompare(a.courseId)
            : a.courseId.localeCompare(b.courseId);
        default:
          return reverseSortDirection
            ? b.name.localeCompare(a.name)
            : a.name.localeCompare(b.name);
      }
    });
  }, [rows, sortBy, reverseSortDirection]);

  const setSorting = (field: SortField) => {
    const reversed = field === sortBy ? !reverseSortDirection : false;
    setTableSettings({ sortBy: field, reverseSortDirection: reversed });
  };

  return (
    <Container size='xl' py='xl'>
      <Group justify='space-between' align='flex-end' gap='md' mb='lg'>
        <Box>
          <Title order={2} size='h3' fw={600}>
            All Courses
          </Title>
          <Text size='sm' c='dimmed'>
            {sortedCourses.length} courses available across all OMS programs
          </Text>
        </Box>
        <Button
          variant='default'
          size='sm'
          leftSection={<IconTrash size={14} aria-hidden />}
          onClick={clearSavedTableSettings}
        >
          Clear saved table settings
        </Button>
      </Group>

      <TableFrame>
        <Table.ScrollContainer minWidth={700} type='native'>
          <Table
            verticalSpacing='sm'
            highlightOnHover
            className='min-w-[700px] [--table-border-color:var(--mantine-color-default-border)]'
          >
            <Table.Thead className={tableHeadClass}>
              <Table.Tr>
                <TableHeader
                  sorted={sortBy === 'name'}
                  reversed={reverseSortDirection}
                  onSort={() => setSorting('name')}
                >
                  Course
                </TableHeader>
                <TableHeader
                  sorted={sortBy === 'difficulty'}
                  reversed={reverseSortDirection}
                  onSort={() => setSorting('difficulty')}
                  ta='center'
                >
                  Difficulty
                </TableHeader>
                <TableHeader
                  sorted={sortBy === 'workload'}
                  reversed={reverseSortDirection}
                  onSort={() => setSorting('workload')}
                  ta='center'
                >
                  Workload
                </TableHeader>
                <TableHeader
                  sorted={sortBy === 'overall'}
                  reversed={reverseSortDirection}
                  onSort={() => setSorting('overall')}
                  ta='center'
                >
                  Rating
                </TableHeader>
                <TableHeader
                  sorted={sortBy === 'reviews'}
                  reversed={reverseSortDirection}
                  onSort={() => setSorting('reviews')}
                  ta='center'
                >
                  Reviews
                </TableHeader>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {sortedCourses.map((course) => (
                <Table.Tr key={course.courseId}>
                  <Table.Td className='min-w-[200px] max-w-[280px]'>
                    <Stack gap={2}>
                      <Anchor
                        component={Link}
                        href={`/course/${course.courseId}`}
                        prefetch={false}
                        fw={500}
                        size='sm'
                        className={courseLinkClass}
                        underline='always'
                      >
                        {course.name}
                      </Anchor>
                      <Group gap={6}>
                        <Badge size='xs' variant='filled' color='dark'>
                          {course.courseId}
                        </Badge>
                        {course.url && (
                          <Tooltip
                            label='View on Georgia Tech website'
                            withArrow
                          >
                            <Anchor
                              href={course.url}
                              target='_blank'
                              rel='noopener noreferrer'
                              aria-label={`View ${course.name} on Georgia Tech website (opens in new tab)`}
                              className={`${courseLinkClass} inline-flex min-h-6 min-w-6 items-center justify-center p-1 leading-none`}
                            >
                              <IconExternalLink size={14} aria-hidden='true' />
                            </Anchor>
                          </Tooltip>
                        )}
                      </Group>
                    </Stack>
                  </Table.Td>
                  <Table.Td ta='center'>
                    <Difficulty value={course.avgDifficulty} />
                  </Table.Td>
                  <Table.Td>
                    <Center>
                      <Workload value={course.avgWorkload} />
                    </Center>
                  </Table.Td>
                  <Table.Td ta='center'>
                    <Rating value={course.avgOverall} />
                  </Table.Td>
                  <Table.Td ta='center'>
                    <Badge
                      variant='filled'
                      size='sm'
                      color={course.numReviews ? '#1971c2' : 'grayMatter.5'}
                      className='text-white'
                    >
                      {course.numReviews}
                    </Badge>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      </TableFrame>
    </Container>
  );
}
