import { fireEvent, render, screen } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { resetCourseDataForTests } from '@/lib/courseData';
import BrowserCourse from './BrowserCourse';

jest.mock('@/components/ReviewCard', () => () => null);
jest.mock('@/components/CourseActionBar', () => () => null);
jest.mock('@/context/AuthContext', () => ({ useAuth: () => null }));
jest.mock('@tabler/icons-react', () => ({
  ...jest.requireActual('@tabler/icons-react'),
  IconMessageCircle: () => null,
}));

const course = (courseNumber, name) => ({
  courseId: `CS-${courseNumber}`,
  departmentId: 'CS',
  courseNumber,
  name,
  aliases: [],
  url: null,
  isFoundational: false,
  isDeprecated: false,
});
const catalog = {
  'CS-6200': course('6200', 'Operating Systems'),
  'CS-6250': course('6250', 'Computer Networks'),
};
const term = {
  term: '202502',
  termName: 'Spring 2025',
  lastUpdated: '2025-01-02T03:04:05.000Z',
};
const section = { sectionNumber: 'O01', enrolled: 10, capacity: 20, seatsAvailable: 10 };
const courses = {
  'CS-6200': { courseId: 'CS-6200', sections: [{ ...section, crn: '12345' }] },
  'CS-6250': { courseId: 'CS-6250', sections: [{ ...section, crn: '67890' }] },
};
const resources = {
  'static/courses.json': catalog,
  'static/course-stats.json': {},
  'data/published-terms.json': { schemaVersion: 1, terms: [term] },
  'data/202502.json': { ...term, courses },
};
const originalFetch = global.fetch;
const originalMatchMedia = window.matchMedia;
const page = (courseId) => (
  <MantineProvider>
    <BrowserCourse courseId={courseId} initialReviews={[]} initialHasMore={false} />
  </MantineProvider>
);

beforeEach(() => {
  jest.replaceProperty(process, 'env', { ...process.env, browserCourseData: 'true' });
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  global.fetch = async (url) => {
    const data = resources[url.replace('https://www.omshub.org/api/course-data/', '')];
    return { ok: !!data, json: async () => data };
  };
});

afterEach(() => {
  resetCourseDataForTests();
  global.fetch = originalFetch;
  window.matchMedia = originalMatchMedia;
  jest.restoreAllMocks();
});

it('recovers the course and registration when the user retries an unavailable catalog', async () => {
  const available = global.fetch;
  global.fetch = async (url) => {
    if (url.endsWith('/courses.json')) throw new TypeError('offline');
    return available(url);
  };
  render(page('CS-6200'));
  expect(await screen.findByRole('alert')).toHaveTextContent(/course catalog/i);
  expect(screen.queryByText('Not offered this term')).toBeNull();

  global.fetch = available;
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  await screen.findByRole('heading', { name: 'Operating Systems' });
  await screen.findByRole('button', { name: /Copy CRN 12345/ });
  expect(screen.queryByRole('alert')).toBeNull();
});

it('replaces the course details and removes the previous CRN while navigating', async () => {
  const view = render(page('CS-6200'));
  await screen.findByRole('button', { name: /Copy CRN 12345/ });
  expect(screen.getByRole('heading', { name: 'Operating Systems' })).toBeInTheDocument();

  view.rerender(page('CS-6250'));
  expect(screen.queryByText('Operating Systems')).toBeNull();
  expect(screen.queryByRole('button', { name: /Copy CRN 12345/ })).toBeNull();
  await screen.findByRole('button', { name: /Copy CRN 67890/ });
  expect(screen.getByRole('heading', { name: 'Computer Networks' })).toBeInTheDocument();
});
