import { Metadata } from 'next';
import LazyScheduleContent from './_components/LazyScheduleContent';

import { getCourseStats } from '@/lib/staticData';

export const metadata: Metadata = {
  title: 'Course Schedule - OMSHub',
  description: 'View Georgia Tech OMS course schedule and enrollment data by semester',
  alternates: {
    canonical: 'https://www.omshub.org/schedule',
  },
};

export default async function SchedulePage() {
  if (process.env.browserCourseData === 'true') return <LazyScheduleContent />;
  const courseStats = await getCourseStats();

  return <LazyScheduleContent courseStats={courseStats} />;
}
