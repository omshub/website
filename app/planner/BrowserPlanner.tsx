'use client';

import { getStudentResource } from '@/lib/courseData';
import { tuitionFile } from '@/lib/studentResourceFields';
import BrowserCourseData from '../_components/BrowserCourseData';
import Planner from './Planner';

function loadTuition() {
  return getStudentResource(tuitionFile);
}

export default function BrowserPlanner() {
  return (
    <BrowserCourseData load={loadTuition} loading='Loading tuition estimates…'>
      {(schedule) => <Planner schedule={schedule} />}
    </BrowserCourseData>
  );
}
