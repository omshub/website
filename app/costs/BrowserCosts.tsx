'use client';

import { getStudentResource } from '@/lib/courseData';
import { tuitionFile, tuitionHistoryFile } from '@/lib/studentResourceFields';
import BrowserCourseData from '../_components/BrowserCourseData';
import CostsContent from './CostsContent';
import type { Query } from './format';

function loadCosts() {
  return Promise.all([
    getStudentResource(tuitionFile),
    getStudentResource(tuitionHistoryFile),
  ]);
}

export default function BrowserCosts(query: Query) {
  return (
    <BrowserCourseData load={loadCosts} loading='Loading tuition and fees…'>
      {([schedule, history]) => (
        <CostsContent
          {...query}
          schedule={schedule ?? undefined}
          history={history ?? undefined}
        />
      )}
    </BrowserCourseData>
  );
}
