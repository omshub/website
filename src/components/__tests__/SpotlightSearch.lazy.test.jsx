import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from '@jest/globals';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { spotlight } from '@mantine/spotlight';
import MantineThemeProvider from '../providers/MantineProvider';
import SpotlightSearch from '../SpotlightSearch';
import { resetCourseDataForTests } from '@/lib/courseData';

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

const originalFetch = global.fetch;

const catalog = {
  'CS-6200': { name: 'Operating Systems', aliases: ['GIOS'] },
};

const stats = {
  'CS-6200': {
    numReviews: 4,
    avgDifficulty: 3.2,
    avgWorkload: 11.8,
    avgOverall: 4.1,
  },
};

const fetchMock = jest.fn();

beforeAll(() => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: jest.fn().mockImplementation((query) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: jest.fn(),
      removeListener: jest.fn(),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      dispatchEvent: jest.fn(),
    })),
  });
  global.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  window.HTMLElement.prototype.scrollIntoView = jest.fn();
});

beforeEach(() => {
  jest.clearAllMocks();
  resetCourseDataForTests();
  global.fetch = fetchMock.mockImplementation(async (url) => ({
    ok: true,
    json: async () => url.endsWith('/courses.json') ? catalog : stats,
  }));
  act(() => spotlight.close());
});

afterEach(() => {
  act(() => spotlight.close());
  cleanup();
  global.fetch = originalFetch;
  jest.restoreAllMocks();
});

const renderSearch = () =>
  render(
    <MantineThemeProvider>
      <SpotlightSearch />
    </MantineThemeProvider>,
  );

describe('SpotlightSearch lazy catalog loading', () => {
  it('does not request course data until search opens and reuses it on later openings', async () => {
    renderSearch();

    expect(fetchMock).not.toHaveBeenCalled();
    act(() => spotlight.open());
    await screen.findByText('Operating Systems');
    expect(fetchMock).toHaveBeenCalledTimes(2);

    act(() => spotlight.close());
    await act(async () => spotlight.open());
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const now = Date.now();
    jest.spyOn(Date, 'now').mockReturnValue(now + 301_000);
    fetchMock.mockImplementation(async (url) => ({
      ok: !url.endsWith('/courses.json'),
      status: 503,
      json: async () => stats,
    }));
    act(() => spotlight.close());
    await act(async () => spotlight.open());
    await waitFor(() => expect(screen.getByText('Operating Systems')).toBeVisible());
    expect(fetchMock).toHaveBeenCalledTimes(4);

    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ ...catalog, 'CS-6250': { name: 'Computer Networks' } }),
    });
    act(() => spotlight.close());
    act(() => spotlight.open());
    await screen.findByText('Computer Networks');
    expect(fetchMock).toHaveBeenCalledTimes(5);
  });

  it('loads on the first keyboard shortcut opening', async () => {
    renderSearch();

    fireEvent.keyDown(document.documentElement, { key: '/', code: 'Slash' });

    await screen.findByPlaceholderText('Search courses...');
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    await screen.findByText('Operating Systems');
  });

  it('does not refetch when initial courses are supplied', async () => {
    render(
      <MantineThemeProvider>
        <SpotlightSearch
          courses={{
            'CS-6200': {
              courseId: 'CS-6200',
              name: 'Operating Systems',
              aliases: ['GIOS'],
              numReviews: 4,
              avgDifficulty: 3.2,
              avgWorkload: 11.8,
              avgOverall: 4.1,
            },
          }}
        />
      </MantineThemeProvider>,
    );

    act(() => spotlight.open());
    await screen.findByPlaceholderText('Search courses...');
    await screen.findByText('Operating Systems');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
