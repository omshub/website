import { renderToStaticMarkup } from 'react-dom/server';
import { MantineProvider } from '@mantine/core';
import ComparePage, { metadata } from './page';
import CourseCompare from './_components/CourseCompare';
import { loadComparePage } from '@/lib/compareDataServer';
import type { ComparePageData } from '@/lib/compareAggregation';

jest.mock('@/lib/compareDataServer', () => ({
  loadComparePage: jest.fn(),
}));

const mockedLoadComparePage = jest.mocked(loadComparePage);

const pageData: ComparePageData = {
  catalog: [
    { courseId: 'CS-6200', name: 'Operating Systems' },
    { courseId: 'CS-7641', name: 'Machine Learning' },
  ],
  selection: {
    ids: ['CS-7641', 'CS-6200'],
    issues: [
      {
        kind: 'retired',
        token: 'CS-9999',
        message: '"CS-9999" is retired and was removed from the comparison.',
      },
    ],
  },
  catalogAvailable: true,
  compare: {
    statsAvailable: true,
    reviewDataAvailable: true,
    schedule: { term: '202702', termName: 'Spring 2027' },
    courses: [
      {
        courseId: 'CS-7641',
        name: 'Machine Learning',
        url: null,
        isFoundational: false,
        workload: 8.5,
        difficulty: 3.5,
        rating: 4.2,
        reviewCount: 4,
        latestReviewTerm: { year: 2026, semester: 'fa' },
        scheduleSectionCount: 1,
        logistics: {
          reportedReviews: 1,
          groupProjects: { yes: 0, no: 1 },
          writingAssignments: { yes: 1, no: 0 },
          examsQuizzes: { yes: 0, no: 1 },
          mandatoryReadings: { yes: 0, no: 1 },
          programmingAssignments: { yes: 1, no: 0 },
          providedDevEnv: { yes: 0, no: 1 },
          relevantWorkExperience: { yes: 1, no: 0 },
        },
      },
      {
        courseId: 'CS-6200',
        name: 'Operating Systems',
        url: 'https://omscs.gatech.edu/cs-6200',
        isFoundational: true,
        workload: 12,
        difficulty: 4,
        rating: 4.5,
        reviewCount: 10,
        latestReviewTerm: { year: 2026, semester: 'sm' },
        scheduleSectionCount: 2,
        logistics: null,
      },
    ],
  },
};

describe('compare page', () => {
  beforeEach(() => {
    mockedLoadComparePage.mockReset();
  });

  it('marks shared comparison pages noindex and never indexes permutations', () => {
    expect(metadata.robots).toEqual({ index: false, follow: true });
    expect(metadata.alternates).toBeUndefined();
  });

  it('reads only the explicit courses parameter and passes sanitized data', async () => {
    mockedLoadComparePage.mockResolvedValueOnce(pageData);

    const page = await ComparePage({
      searchParams: Promise.resolve({
        courses: 'CS-7641,CS-6200',
        email: 'visitor@example.com',
        review: 'private-note',
      }),
    });

    expect(mockedLoadComparePage).toHaveBeenCalledTimes(1);
    expect(mockedLoadComparePage).toHaveBeenCalledWith('CS-7641,CS-6200');
    expect(page.type).toBe(CourseCompare);
    expect(page.props).toEqual({
      catalog: pageData.catalog,
      initialSelection: ['CS-7641', 'CS-6200'],
      initialCompare: pageData.compare,
      initialIssues: pageData.selection.issues,
      catalogAvailable: true,
    });
  });

  it('passes no selection when the page opens without courses', async () => {
    mockedLoadComparePage.mockResolvedValueOnce({
      catalog: pageData.catalog,
      selection: { ids: [], issues: [] },
      compare: null,
      catalogAvailable: true,
    });

    const page = await ComparePage({
      searchParams: Promise.resolve({ utm_source: 'ignored' }),
    });

    expect(mockedLoadComparePage).toHaveBeenCalledWith(null);
    expect(page.props.initialSelection).toEqual([]);
    expect(page.props.initialCompare).toBeNull();
  });

  it('renders the shared comparison server-side with only public IDs in the link', () => {
    const html = renderToStaticMarkup(
      <MantineProvider>
        <CourseCompare
          catalog={pageData.catalog}
          initialSelection={pageData.selection.ids}
          initialCompare={pageData.compare}
          initialIssues={pageData.selection.issues}
          catalogAvailable
        />
      </MantineProvider>,
    );

    expect(html).toContain('Compare courses');
    expect(html).toContain('Machine Learning');
    expect(html).toContain('Operating Systems');
    expect(html).toContain('8.5 h/wk');
    expect(html).toContain('4.5 / 5');
    expect(html).toContain('Spring 2027 · 2 sections listed');
    expect(html).toContain('/compare?courses=CS-7641,CS-6200');
    expect(html).not.toContain('visitor@example.com');
    expect(html).not.toContain('private-note');
  });
});
