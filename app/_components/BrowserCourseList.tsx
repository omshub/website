'use client';

import { Container } from '@mantine/core';
import BrowserCourseData, { loadCourses } from './BrowserCourseData';
import {
  type CoursesTableProps,
  getCourseTableRows,
  getHeroStats,
} from './courseTableRows';
import HeroSection from './HeroSection';
import CoursesTable from './CoursesTable';

export default function BrowserCourseList({
  home = false,
  coursePrograms,
}: {
  home?: boolean;
  coursePrograms: CoursesTableProps['coursePrograms'];
}) {
  return (
    <BrowserCourseData load={loadCourses}>
      {(courses) => {
        const rows = getCourseTableRows(courses);
        const table = (
          <CoursesTable rows={rows} coursePrograms={coursePrograms} />
        );
        if (!home) return table;
        return (
          <>
            <HeroSection stats={getHeroStats(rows)} />
            <Container size='xl' py='xl'>
              {table}
            </Container>
          </>
        );
      }}
    </BrowserCourseData>
  );
}
