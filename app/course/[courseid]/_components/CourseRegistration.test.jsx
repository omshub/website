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
} from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { resetCourseDataForTests } from '@/lib/courseData';
import CourseRegistration from './CourseRegistration';
import * as registration from './registration';

jest.mock('./registration', () => ({
  ...jest.requireActual('./registration'),
  discoverRegistration: jest.fn(),
}));
const section = {
  crn: '25469',
  sectionNumber: 'O01',
  enrolled: 10,
  capacity: 1300,
  seatsAvailable: 1290,
};
const snapshot = {
  term: '202702',
  courses: { 'CS-6200': { courseId: 'CS-6200', sections: [section] } },
};
const writeText = jest.fn();
const show = (courseId = 'CS-6200') =>
  render(
    <MantineProvider>
      <CourseRegistration courseId={courseId} />
    </MantineProvider>,
  );
beforeAll(() => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: () => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    }),
  });
  global.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText },
  });
});
beforeEach(() => {
  jest
    .mocked(registration.discoverRegistration)
    .mockReset()
    .mockResolvedValue({ snapshot });
  writeText.mockReset().mockResolvedValue(undefined);
});
afterEach(cleanup);

describe('published registration updates', () => {
  const originalFetch = global.fetch;
  const spring = {
    term: '202702',
    termName: 'Spring 2027',
    lastUpdated: '2026-11-01T00:00:00.000Z',
  };
  const summer = {
    term: '202705',
    termName: 'Summer 2027',
    lastUpdated: '2026-11-02T00:00:00.000Z',
  };
  const updated = { ...spring, lastUpdated: '2026-11-03T00:00:00.000Z' };
  const data = (entry, crn) => ({
    ...entry,
    courses: crn
      ? {
          'CS-6200': {
            courseId: 'CS-6200',
            sections: [
              {
                ...section,
                crn,
                enrolled: section.capacity,
                seatsAvailable: 0,
              },
            ],
          },
        }
      : {},
  });
  const advance = (minutes) =>
    act(async () => {
      jest.advanceTimersByTime(minutes * 60_000);
    });
  let entry;
  let published;
  let requests;

  beforeEach(() => {
    jest.useFakeTimers();
    resetCourseDataForTests();
    registration.discoverRegistration.mockImplementation(
      jest.requireActual('./registration').discoverRegistration,
    );
    entry = spring;
    published = data(spring, '25469');
    requests = [];
    global.fetch = async (url) => {
      const path = url.split('/').at(-1);
      requests.push(path);
      const payload =
        path === 'published-terms.json'
          ? { schemaVersion: 1, terms: [entry] }
          : published;
      if (!payload) return { ok: false, status: 404 };
      return { ok: true, json: async () => payload };
    };
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
    resetCourseDataForTests();
    global.fetch = originalFetch;
  });

  it('coalesces initial and return checks, including an offering added at zero seats', async () => {
    published = data(spring);
    show();
    show('CS-6250');
    await advance(0);
    expect(screen.getAllByText('Not offered this term')).toHaveLength(2);
    await advance(5);
    expect(requests).toEqual([
      'published-terms.json',
      '202702.json',
      'published-terms.json',
    ]);
    const hidden = jest.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    fireEvent(document, new Event('visibilitychange'));
    entry = updated;
    published = data(updated, '25470');
    await advance(15);
    expect(requests).toHaveLength(3);
    hidden.mockReturnValue(false);
    fireEvent(document, new Event('visibilitychange'));
    fireEvent(window, new Event('focus'));
    await advance(0);
    expect(
      screen.getByRole('button', { name: /Copy CRN 25470/ }),
    ).toBeVisible();
    expect(screen.getByText('Not offered this term')).toBeVisible();
    expect(requests.slice(3)).toEqual(['published-terms.json', '202702.json']);
  });

  it('keeps the last good CRN on a mixed or invalid revision, then follows the newest term only', async () => {
    show();
    await advance(0);
    entry = updated;
    await advance(5);
    expect(screen.getByText(/may be out of date/)).toBeVisible();
    published = data(updated, 'invalid');
    await advance(5);
    expect(
      screen.getByRole('button', { name: /Copy CRN 25469/ }),
    ).toBeVisible();
    published = data(updated, '25471');
    await advance(10);
    expect(
      screen.getByRole('button', { name: /Copy CRN 25471/ }),
    ).toBeVisible();
    expect(screen.queryByText(/may be out of date/)).toBeNull();

    entry = summer;
    published = data(summer, '35469');
    await advance(5);
    expect(screen.getByText('Summer 2027')).toBeVisible();
    expect(
      screen.getByRole('button', { name: /Copy CRN 35469/ }),
    ).toBeVisible();
    entry = updated;
    await advance(5);
    expect(screen.queryByText('Spring 2027')).toBeNull();
    expect(requests.slice(-2)).toEqual(['202705.json', 'published-terms.json']);
  });

  it('recovers an unavailable first term without manual retry', async () => {
    published = null;
    show();
    await advance(0);
    expect(screen.getByRole('button', { name: /Retry/ })).toBeVisible();
    published = data(spring, '25469');
    await advance(5);
    expect(
      screen.getByRole('button', { name: /Copy CRN 25469/ }),
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: /Retry/ })).toBeNull();
  });
});

describe('CourseRegistration', () => {
  it('shows only the semester and copyable CRN, not an enrollment dashboard', async () => {
    show();
    await screen.findByRole('button', { name: /Copy CRN 25469/ });
    expect(screen.getByText('Spring 2027')).toBeDefined();
    expect(screen.queryByRole('heading')).toBeNull();
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(
      screen.queryByText(/enrolled|seats available|waitlisted|Data updated/i),
    ).toBeNull();
    expect(screen.queryByText('O01')).toBeNull();
  });
  it('copies the exact CRN and announces success', async () => {
    show();
    fireEvent.click(
      await screen.findByRole('button', { name: /Copy CRN 25469/ }),
    );
    await screen.findByText('CRN 25469 copied.');
    expect(writeText).toHaveBeenCalledWith('25469');
  });
  it('provides a manual-copy fallback when copying fails', async () => {
    writeText.mockRejectedValueOnce(new Error('denied'));
    show();
    fireEvent.click(
      await screen.findByRole('button', { name: /Copy CRN 25469/ }),
    );
    await screen.findByText('Could not copy. Select CRN 25469 manually.');
    expect(screen.queryByText('CRN 25469 copied.')).toBeNull();
  });
  it('labels every section when more than one CRN exists', async () => {
    jest.mocked(registration.discoverRegistration).mockResolvedValue({
      snapshot: {
        ...snapshot,
        courses: {
          'CS-6200': {
            courseId: 'CS-6200',
            sections: [
              section,
              { ...section, crn: '25470', sectionNumber: 'O02' },
            ],
          },
        },
      },
    });
    show();
    await screen.findByRole('button', { name: /Copy CRN 25470/ });
    expect(
      screen.getByRole('button', { name: /Copy CRN 25469/ }),
    ).toBeDefined();
    expect(screen.getByText('O01')).toBeDefined();
    expect(screen.getByText('O02')).toBeDefined();
  });
  it('identifies the program before students copy a shared course CRN', async () => {
    jest.mocked(registration.discoverRegistration).mockResolvedValue({
      snapshot: {
        ...snapshot,
        courses: {
          'CS-6035': {
            courseId: 'CS-6035',
            sections: [
              { ...section, crn: '24401' },
              { ...section, crn: '26153', sectionNumber: 'OCY' },
            ],
          },
        },
      },
    });
    show('CS-6035');
    const cyber = await screen.findByRole('button', {
      name: /Copy CRN 26153 for OMSCY/,
    });
    expect(cyber).toHaveTextContent('OMSCY');
    expect(
      screen.getByRole('button', { name: /Copy CRN 24401 for OMSCS/ }),
    ).toHaveTextContent('OMSCS');
    fireEvent.click(cyber);
    await screen.findByText('CRN 26153 copied.');
    expect(writeText).toHaveBeenCalledWith('26153');
  });
  it('identifies a lone analytics section without requiring a second CRN', async () => {
    jest.mocked(registration.discoverRegistration).mockResolvedValue({
      snapshot: {
        ...snapshot,
        courses: {
          'CSE-6040': {
            courseId: 'CSE-6040',
            sections: [{ ...section, crn: '25244', sectionNumber: 'OAN' }],
          },
        },
      },
    });
    show('CSE-6040');
    expect(
      await screen.findByRole('button', { name: /Copy CRN 25244 for OMSA/ }),
    ).toHaveTextContent('OMSA');
  });
  it('keeps the term explicit when the course is not offered and never shows an old CRN', async () => {
    show('CS-8803-O08');
    await screen.findByText('Not offered this term');
    expect(screen.getByText('Spring 2027')).toBeDefined();
    expect(screen.queryByRole('button', { name: /Copy CRN/ })).toBeNull();
    expect(
      screen.getByRole('link', { name: 'Schedule' }).getAttribute('href'),
    ).toBe('/schedule');
  });
  it('distinguishes unavailable data from not offered and supports retry', async () => {
    jest
      .mocked(registration.discoverRegistration)
      .mockRejectedValueOnce(new Error('offline'));
    show();
    await screen.findByRole('alert');
    expect(screen.queryByText('Not offered this term')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByRole('button', { name: /Copy CRN 25469/ });
  });
  it('ignores late results for the previous course and aborts its request', async () => {
    let resolveOld;
    jest
      .mocked(registration.discoverRegistration)
      .mockReturnValueOnce(
        new Promise((resolve) => {
          resolveOld = resolve;
        }),
      )
      .mockResolvedValueOnce({ snapshot });
    const view = show('CS-8803-O08');
    view.rerender(
      <MantineProvider>
        <CourseRegistration courseId='CS-6200' />
      </MantineProvider>,
    );
    await screen.findByRole('button', { name: /Copy CRN 25469/ });
    await act(async () =>
      resolveOld({ snapshot: { ...snapshot, courses: {} } }),
    );
    expect(screen.queryByText('Not offered this term')).toBeNull();
    expect(
      screen.getByRole('button', { name: /Copy CRN 25469/ }),
    ).toBeDefined();
    expect(registration.discoverRegistration.mock.calls[0][0].aborted).toBe(
      true,
    );
  });
  it('keeps the latest copy failure when an earlier copy resolves late', async () => {
    let resolveOld;
    writeText
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveOld = resolve;
          }),
      )
      .mockRejectedValueOnce(new Error('denied'));
    show();
    const button = await screen.findByRole('button', {
      name: /Copy CRN 25469/,
    });
    fireEvent.click(button);
    fireEvent.click(button);
    await screen.findByText('Could not copy. Select CRN 25469 manually.');
    await act(async () => resolveOld());
    expect(
      screen.getByText('Could not copy. Select CRN 25469 manually.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('CRN 25469 copied.')).toBeNull();
    expect(writeText).toHaveBeenCalledTimes(2);
  });
  it('ignores a late failure after the previous course request is aborted', async () => {
    let rejectOld;
    registration.discoverRegistration
      .mockReturnValueOnce(
        new Promise((_, reject) => {
          rejectOld = reject;
        }),
      )
      .mockResolvedValueOnce({ snapshot });
    const view = show('CS-8803-O08');
    view.rerender(
      <MantineProvider>
        <CourseRegistration courseId='CS-6200' />
      </MantineProvider>,
    );
    await screen.findByRole('button', { name: /Copy CRN 25469/ });
    await act(async () => rejectOld(new Error('late offline')));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(
      screen.getByRole('button', { name: /Copy CRN 25469/ }),
    ).toBeInTheDocument();
  });
});
