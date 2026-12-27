'use client';

import type { ComponentProps } from 'react';
import { getCourseCatalog } from '@/lib/courseData';
import BrowserCourseData from '../../_components/BrowserCourseData';
import RecentsContent from './RecentsContent';

export default function BrowserRecents(props: Omit<ComponentProps<typeof RecentsContent>, 'coursesDataStatic'>) {
  return (
    <BrowserCourseData load={getCourseCatalog}>
      {(catalog) => <RecentsContent {...props} coursesDataStatic={catalog} />}
    </BrowserCourseData>
  );
}
