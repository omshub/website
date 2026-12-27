'use client';

import BrowserCourseData, { loadCourses } from './BrowserCourseData';
import { getCourseTableRows, getHeroStats } from './courseTableRows';
import HeroSection from './HeroSection';
import LazyCoursesTable from './LazyCoursesTable';

export default function BrowserCourseList({ home = false }: { home?: boolean }) {
  return (
    <BrowserCourseData load={loadCourses}>
      {(courses) => {
        const rows = getCourseTableRows(courses);
        return (
          <>
            {home && <HeroSection stats={getHeroStats(rows)} />}
            <LazyCoursesTable rows={rows} />
          </>
        );
      }}
    </BrowserCourseData>
  );
}
