import { createElement, isValidElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MantineProvider } from '@mantine/core';
import HomePage, { metadata } from './page';
import CoursesPage from './course/page';
import CoursesTable from './_components/CoursesTable';
import HeroSection from './_components/HeroSection';

jest.mock('./_components/CoursesTable', () => jest.fn(() => null));

jest.mock('@/lib/staticData', () => ({
  getCoursesDataStatic: async () => ({
    'CS-6200': {
      name: 'Graduate Introduction to Operating Systems',
      url: 'https://omscs.gatech.edu/cs-6200',
      aliases: ['GIOS'],
      isFoundational: true,
    },
    'CS-6250': { name: 'Computer Networks', url: null },
    'CS-9999': { name: 'Retired', isDeprecated: true },
  }),
  getCourseStats: async () => ({
    'CS-6200': {
      numReviews: 3,
      avgDifficulty: 3.75,
      avgWorkload: 12.5,
      avgOverall: 4.25,
      reviewsCountsByYearSem: { 2025: { fa: 3 } },
    },
  }),
  getGlobalStats: async () => null,
}));

const home = () => HomePage({ searchParams: Promise.resolve({}) });

describe('course listings', () => {
  it.each([
    ['/', home],
    ['/course', CoursesPage],
  ] as const)(
    'sends only table fields to server-rendered courses on %s',
    async (_, load) => {
      const table = jest.mocked(CoursesTable).mockClear();
      renderToStaticMarkup(createElement(MantineProvider, null, await load()));
      expect(table).toHaveBeenCalledTimes(1);
      expect(table.mock.calls[0][0]).toStrictEqual({
        coursePrograms: expect.objectContaining({
          'CS-6250': expect.arrayContaining(['cs', 'cy']),
          'CS-6200': ['cs'],
        }),
        specializations: expect.objectContaining({
          'cs:ml': expect.objectContaining({ name: 'Machine Learning' }),
          'a:ba': expect.objectContaining({ name: 'Business Analytics' }),
          'cy:is': expect.objectContaining({ name: 'Information Security' }),
        }),
        rows: [
          {
            courseId: 'CS-6250',
            name: 'Computer Networks',
            url: null,
            numReviews: 0,
            avgDifficulty: null,
            avgWorkload: null,
            avgOverall: null,
          },
          {
            courseId: 'CS-6200',
            name: 'Graduate Introduction to Operating Systems',
            url: 'https://omscs.gatech.edu/cs-6200',
            numReviews: 3,
            avgDifficulty: 3.75,
            avgWorkload: 12.5,
            avgOverall: 4.25,
          },
        ],
      });
    },
  );

  it('counts unreviewed courses and falls back to weighted hours', async () => {
    const page = await home();
    const children = Array.isArray(page.props.children)
      ? page.props.children
      : [page.props.children];
    const hero = children.find(
      (child: unknown) => isValidElement(child) && child.type === HeroSection,
    );
    expect(hero?.props.stats).toEqual({
      totalCourses: 2,
      totalReviews: 3,
      hoursSuffered: 38,
    });
  });

  it('gives the home page a unique www canonical without a duplicated title suffix', () => {
    expect(metadata.title).toEqual({
      absolute: 'OMSHub - Georgia Tech OMS Course Reviews',
    });
    expect(metadata.alternates?.canonical).toBe('https://www.omshub.org');
    expect(metadata.description).toContain('OMSCS, OMSA, and OMSCY');
    expect(metadata.openGraph).toEqual(
      expect.objectContaining({ url: 'https://www.omshub.org' }),
    );
  });
});
