import { getCoursesDataStatic, getCourseStats } from '@/lib/staticData';
import { buildPageMetadata } from '@/lib/siteMetadata';
import { mapDynamicCoursesDataToCourses } from '@/lib/utilities';
import {
  coursePrograms,
  courseSpecializations,
} from '../_components/coursePrograms';
import { getCourseTableRows } from '../_components/courseTableRows';
import BrowserCourseList from '../_components/BrowserCourseList';
import CoursesTable from '../_components/CoursesTable';
import PageLayout from '../_components/PageLayout';

export const metadata = buildPageMetadata({
  title: 'All Courses',
  description:
    'Browse the Georgia Tech OMS course catalog with student review counts, ratings, difficulty, and weekly workload.',
  path: '/course',
});

async function courseTable() {
  if (process.env.browserCourseData === 'true')
    return (
      <BrowserCourseList
        coursePrograms={coursePrograms}
        specializations={courseSpecializations}
      />
    );
  const [coursesDataDynamic, coursesDataStatic] = await Promise.all([
    getCourseStats(),
    getCoursesDataStatic(),
  ]);
  const coursesData = mapDynamicCoursesDataToCourses(
    coursesDataDynamic,
    coursesDataStatic,
  );
  return (
    <CoursesTable
      rows={getCourseTableRows(coursesData)}
      coursePrograms={coursePrograms}
      specializations={courseSpecializations}
    />
  );
}

export default async function CoursesPage() {
  return (
    <PageLayout
      size='xl'
      badge='Course Catalog'
      title='All Courses'
      description='Browse all Georgia Tech OMS courses. View reviews, ratings, difficulty scores, and workload information.'
    >
      {await courseTable()}
    </PageLayout>
  );
}
