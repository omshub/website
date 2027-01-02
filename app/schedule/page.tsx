import { Metadata } from 'next';
import { courseSpecializations } from '../_components/coursePrograms';
import ScheduleContent from './_components/ScheduleContent';
import { getInitialScheduleData } from './_lib/serverSchedule';
import { buildPageMetadata } from '@/lib/siteMetadata';
import { getCourseStats } from '@/lib/staticData';

export const metadata: Metadata = buildPageMetadata({
  title: 'Course Schedule',
  description:
    'Compare Georgia Tech OMS course sections by semester, including CRNs, seats, waitlists, difficulty, and weekly workload from student reviews.',
  path: '/schedule',
});

export default async function SchedulePage() {
  if (process.env.browserCourseData === 'true') {
    return <ScheduleContent specializations={courseSpecializations} />;
  }
  const [courseStats, initialData] = await Promise.all([
    getCourseStats(),
    getInitialScheduleData().catch(() => undefined),
  ]);

  return (
    <ScheduleContent
      courseStats={courseStats}
      initialData={initialData}
      specializations={courseSpecializations}
    />
  );
}
