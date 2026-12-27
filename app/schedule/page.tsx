import { Metadata } from 'next';
import LazyScheduleContent from './_components/LazyScheduleContent';

import { getCourseStats } from '@/lib/staticData';

export const metadata: Metadata = {
  title: 'Course Schedule - OMSHub',
  description: 'View Georgia Tech OMS course schedule and enrollment data by semester',
};

export default async function SchedulePage() {
  const courseStats = await getCourseStats();

  return <LazyScheduleContent courseStats={courseStats} />;
}
