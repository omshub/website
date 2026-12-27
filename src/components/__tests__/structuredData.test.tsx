/** @jest-environment node */

import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Course } from '@/lib/types';
import { readCourseData } from '@/lib/courseDataSource';
import { getCoursesDataStatic } from '@/lib/staticData';
import {
  BreadcrumbSchema,
  CourseSchema,
  OrganizationSchema,
  WebsiteSchema,
} from '@/components/StructuredData';

jest.mock('@/lib/courseDataSource', () => ({ readCourseData: jest.fn() }));

function readSchemas(element: ReactElement) {
  const html = renderToStaticMarkup(element);
  return Array.from(
    html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g),
    (match) => JSON.parse(match[1]),
  );
}

const course: Course = {
  courseId: 'CS-7646',
  name: 'Machine Learning for Trading',
  departmentId: 'CS',
  courseNumber: '7646',
  url: 'https://omscs.gatech.edu/cs-7646-machine-learning-trading',
  aliases: ['ML4T'],
  isDeprecated: false,
  isFoundational: false,
  numReviews: 12,
  avgDifficulty: 2.8,
  avgWorkload: 10,
  avgOverall: 4.7,
  avgStaffSupport: null,
  reviewsCountsByYearSem: {},
};

describe('structured data', () => {
  it('publishes www organization and website URLs without an unsupported search action', () => {
    const [organization] = readSchemas(<OrganizationSchema />);
    expect(organization.url).toBe('https://www.omshub.org');
    expect(organization.logo).toBe('https://www.omshub.org/logo.png');

    const [website] = readSchemas(<WebsiteSchema />);
    expect(website.url).toBe('https://www.omshub.org');
    expect(website.potentialAction).toBeUndefined();
  });

  it('points the Course node at the review page and keeps the official school link as sameAs', () => {
    const [schema] = readSchemas(<CourseSchema course={course} />);
    expect(schema.url).toBe('https://www.omshub.org/course/CS-7646');
    expect(schema.sameAs).toBe(
      'https://omscs.gatech.edu/cs-7646-machine-learning-trading',
    );
    expect(schema.alternateName).toEqual(['ML4T']);
    expect(schema.description).toContain('Based on 12 student reviews.');
    expect(schema.description).toContain('Average difficulty: 2.8/5.');
    expect(schema.description).toContain('Weekly workload: 10.0 hrs/wk.');
    expect(schema.description).toContain('Overall rating: 4.7/5.');
    expect(schema.aggregateRating).toEqual(
      expect.objectContaining({
        ratingValue: '4.7',
        ratingCount: 12,
        reviewCount: 12,
      }),
    );
  });

  it('omits aggregateRating for an unrated course', () => {
    const [schema] = readSchemas(
      <CourseSchema
        course={{
          ...course,
          courseId: 'CS-6250',
          name: 'Computer Networks',
          aliases: ['CN'],
          url: null,
          numReviews: 0,
          avgDifficulty: null,
          avgWorkload: null,
          avgOverall: null,
        }}
      />,
    );
    expect(schema.aggregateRating).toBeUndefined();
    expect(schema.url).toBe('https://www.omshub.org/course/CS-6250');
    expect(schema.description).toContain('No student reviews yet.');
    expect(schema.sameAs).toBeUndefined();
  });

  it('escapes script-breaking data in all JSON-LD output', async () => {
    const hostile = '</script><script>alert("x")</script>';
    jest.mocked(readCourseData).mockResolvedValueOnce({
      status: 200,
      data: { [course.courseId]: { ...course, name: hostile, aliases: [hostile] } },
      ttl: 3600,
    });
    const catalog = await getCoursesDataStatic();
    const [courseSchema] = readSchemas(
      <CourseSchema
        course={{ ...course, ...catalog[course.courseId] }}
        reviews={[
          {
            reviewId: 'r1',
            courseId: 'CS-7646',
            year: 2026,
            semesterId: 'fa',
            isLegacy: false,
            reviewerId: 'user-1',
            isGTVerifiedReviewer: false,
            created: Date.UTC(2026, 11, 1),
            modified: null,
            body: hostile,
            upvotes: 0,
            downvotes: 0,
            workload: 10,
            difficulty: 3,
            overall: 5,
          },
        ]}
      />,
    );
    const [breadcrumb] = readSchemas(
      <BreadcrumbSchema
        items={[{ name: hostile, url: 'https://www.omshub.org/course/CS-7646' }]}
      />,
    );
    expect(courseSchema.name).toBe(hostile);
    expect(courseSchema.review[0].reviewBody).toBe(hostile);
    expect(breadcrumb.itemListElement[0].name).toBe(hostile);
    const rendered = renderToStaticMarkup(
      <BreadcrumbSchema
        items={[{ name: hostile, url: 'https://www.omshub.org/course/CS-7646' }]}
      />,
    );
    expect(rendered).not.toContain('</script><script>');
  });
});
