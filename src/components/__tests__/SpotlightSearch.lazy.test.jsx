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
import { getCourseCatalog, getCourseStats } from '@/lib/courseData';

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

jest.mock('@/lib/courseData', () => ({
  getCourseCatalog: jest.fn(),
  getCourseStats: jest.fn(),
}));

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

const mockedGetCourseCatalog = jest.mocked(getCourseCatalog);
const mockedGetCourseStats = jest.mocked(getCourseStats);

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
  mockedGetCourseCatalog.mockResolvedValue(catalog);
  mockedGetCourseStats.mockResolvedValue(stats);
  act(() => spotlight.close());
});

afterEach(() => {
  act(() => spotlight.close());
  cleanup();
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

    expect(mockedGetCourseCatalog).not.toHaveBeenCalled();
    expect(mockedGetCourseStats).not.toHaveBeenCalled();

    act(() => spotlight.open());
    await screen.findByPlaceholderText('Search courses...');
    await waitFor(() => expect(mockedGetCourseCatalog).toHaveBeenCalledTimes(1));
    expect(mockedGetCourseStats).toHaveBeenCalledTimes(1);
    await screen.findByText('Operating Systems');

    act(() => spotlight.close());
    act(() => spotlight.open());
    await act(async () => {});
    expect(mockedGetCourseCatalog).toHaveBeenCalledTimes(1);
    expect(mockedGetCourseStats).toHaveBeenCalledTimes(1);
  });

  it('loads on the first keyboard shortcut opening', async () => {
    renderSearch();

    fireEvent.keyDown(document.documentElement, { key: '/', code: 'Slash' });

    await screen.findByPlaceholderText('Search courses...');
    await waitFor(() => expect(mockedGetCourseCatalog).toHaveBeenCalledTimes(1));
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
    expect(mockedGetCourseCatalog).not.toHaveBeenCalled();
    expect(mockedGetCourseStats).not.toHaveBeenCalled();
  });
});
