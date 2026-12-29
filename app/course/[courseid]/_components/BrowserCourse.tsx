'use client';

import type { ReactNode } from 'react';
import { notFound } from 'next/navigation';
import type { Review, TCourseId } from '@/lib/types';
import BrowserCourseData, { loadCourses } from '../../../_components/BrowserCourseData';
import CourseContent from './CourseContent';

export default function BrowserCourse({ courseId, historicalWorkload, initialReviews, initialHasMore }: {
  courseId: TCourseId;
  historicalWorkload?: ReactNode;
  initialReviews: Review[];
  initialHasMore: boolean;
}) {
  return (
    <BrowserCourseData load={loadCourses}>
      {(courses) => {
        if (!Object.hasOwn(courses, courseId)) notFound();
        const course = courses[courseId];
        return (
          <CourseContent
            key={courseId}
            courseData={course}
            historicalWorkload={historicalWorkload}
            initialReviews={initialReviews}
            initialHasMore={initialHasMore}
            totalReviewCount={course.numReviews || initialReviews.length}
          />
        );
      }}
    </BrowserCourseData>
  );
}
