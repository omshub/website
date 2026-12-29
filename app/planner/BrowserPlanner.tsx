'use client';

import { getStudentResource } from '@/lib/courseData';
import { tuitionFile } from '@/lib/studentResourceFields';
import { stats } from '@/lib/courseDataFields';
import { weeklyHours } from './_lib/workload';
import BrowserCourseData from '../_components/BrowserCourseData';
import Planner from './Planner';

async function loadPlanner() {
  const [schedule, aggregates] = await Promise.all([
    getStudentResource(tuitionFile),
    getStudentResource({ path: 'static/course-stats.json', project: stats }),
  ]);
  return { schedule, workloads: weeklyHours(aggregates ?? {}) };
}

export default function BrowserPlanner() {
  return (
    <BrowserCourseData load={loadPlanner} loading='Loading estimates…'>
      {(data) => <Planner {...data} />}
    </BrowserCourseData>
  );
}
