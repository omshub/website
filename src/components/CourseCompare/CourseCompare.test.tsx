import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { useState } from 'react';
import { MantineProvider } from '@mantine/core';
import CourseCompare from './CourseCompare';
import type {
  CompareCourseRow,
  CompareLogistics,
  ComparePayload,
} from '@/lib/courseCompare';

jest.mock('next/link', () => {
  const React = require('react');
  return {
    __esModule: true,
    default: ({
      href,
      children,
      prefetch: _prefetch,
      ...rest
    }: {
      href: string;
      children?: unknown;
      prefetch?: boolean;
      [key: string]: unknown;
    }) => React.createElement('a', { href, ...rest }, children),
  };
});

const catalog = [
  { courseId: 'CS-6200', name: 'Operating Systems' },
  { courseId: 'CS-6250', name: 'Computer Networks' },
  { courseId: 'CS-7641', name: 'Machine Learning' },
  { courseId: 'CS-8803-O04', name: 'Special Topics' },
];

const logisticsFor6200: CompareLogistics = {
  reportedReviews: 2,
  groupProjects: { yes: 1, no: 1 },
  writingAssignments: { yes: 2, no: 0 },
  examsQuizzes: { yes: 1, no: 1 },
  mandatoryReadings: { yes: 0, no: 2 },
  programmingAssignments: { yes: 2, no: 0 },
  providedDevEnv: { yes: 1, no: 1 },
  relevantWorkExperience: { yes: 1, no: 1 },
};

const emptyLogistics: CompareLogistics = {
  reportedReviews: 0,
  groupProjects: { yes: 0, no: 0 },
  writingAssignments: { yes: 0, no: 0 },
  examsQuizzes: { yes: 0, no: 0 },
  mandatoryReadings: { yes: 0, no: 0 },
  programmingAssignments: { yes: 0, no: 0 },
  providedDevEnv: { yes: 0, no: 0 },
  relevantWorkExperience: { yes: 0, no: 0 },
};

const rows: Record<string, CompareCourseRow> = {
  'CS-6200': {
    courseId: 'CS-6200',
    name: 'Operating Systems',
    url: 'https://omscs.gatech.edu/cs-6200',
    isFoundational: true,
    workload: 12.5,
    difficulty: 4,
    rating: 4.5,
    reviewCount: 10,
    latestReviewTerm: { year: 2026, semester: 'fa' },
    scheduleSectionCount: 2,
    logistics: logisticsFor6200,
  },
  'CS-6250': {
    courseId: 'CS-6250',
    name: 'Computer Networks',
    url: null,
    isFoundational: false,
    workload: null,
    difficulty: 3,
    rating: 4,
    reviewCount: 5,
    latestReviewTerm: { year: 2025, semester: 'sp' },
    scheduleSectionCount: 1,
    logistics: {
      reportedReviews: 1,
      groupProjects: { yes: 1, no: 0 },
      writingAssignments: { yes: 0, no: 0 },
      examsQuizzes: { yes: 1, no: 0 },
      mandatoryReadings: { yes: 0, no: 0 },
      programmingAssignments: { yes: 1, no: 0 },
      providedDevEnv: { yes: 0, no: 0 },
      relevantWorkExperience: { yes: 0, no: 1 },
    },
  },
  'CS-7641': {
    courseId: 'CS-7641',
    name: 'Machine Learning',
    url: null,
    isFoundational: false,
    workload: 8,
    difficulty: null,
    rating: null,
    reviewCount: 0,
    latestReviewTerm: null,
    scheduleSectionCount: 0,
    logistics: emptyLogistics,
  },
};

function payloadFor(
  ids: string[],
  overrides: Partial<ComparePayload> = {},
): ComparePayload {
  return {
    courses: ids.map((id) => rows[id]),
    statsAvailable: true,
    reviewDataAvailable: true,
    schedule: { term: '202702', termName: 'Spring 2027' },
    ...overrides,
  };
}

type RenderCompareProps = Partial<
  Omit<React.ComponentProps<typeof CourseCompare>, 'selection' | 'issues'>
> & {
  initialSelection?: string[];
  initialIssues?: React.ComponentProps<typeof CourseCompare>['issues'];
};

function ControlledCompare({
  initialSelection = ['CS-6200', 'CS-7641'],
  initialIssues = [],
  initialCompare,
  onSelectionChange,
  ...props
}: RenderCompareProps) {
  const [selection, setSelection] = useState(initialSelection);
  const [seededCompare] = useState(
    () => initialCompare ?? payloadFor(initialSelection),
  );
  return (
    <CourseCompare
      anchorCourseId={initialSelection[0] ?? 'CS-6200'}
      onClose={jest.fn()}
      catalog={catalog}
      catalogAvailable
      {...props}
      selection={selection}
      issues={initialIssues}
      initialCompare={seededCompare}
      onSelectionChange={(ids) => {
        setSelection(ids);
        onSelectionChange?.(ids);
      }}
    />
  );
}

function renderCompare(props: RenderCompareProps = {}) {
  return render(
    <MantineProvider>
      <ControlledCompare {...props} />
    </MantineProvider>,
  );
}

function cardFor(courseId: string) {
  const card = document.querySelector(
    `[data-compare-course="${courseId}"]`,
  ) as HTMLElement | null;
  if (!card) throw new Error(`Missing card for ${courseId}`);
  return within(card);
}

const originalFetch = global.fetch;
let writeTextMock: jest.Mock;

beforeAll(() => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: jest.fn().mockImplementation((query: string) => ({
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
  Object.defineProperty(global.navigator, 'clipboard', {
    configurable: true,
    value: { writeText: jest.fn() },
  });
});

beforeEach(() => {
  window.history.replaceState(null, '', '/course/CS-6200');
  window.localStorage.clear();
  writeTextMock = navigator.clipboard.writeText as jest.Mock;
  writeTextMock.mockReset();
  writeTextMock.mockResolvedValue(undefined);
  global.fetch = jest.fn() as unknown as typeof fetch;
});

afterEach(() => {
  cleanup();
  global.fetch = originalFetch;
  jest.restoreAllMocks();
});

describe('CourseCompare', () => {
  it('renders metrics, missing labels, schedule context, logistics, total, and strict share link', async () => {
    window.history.replaceState(null, '', '/course/CS-6200?utm_source=test');
    renderCompare();

    expect(window.location.pathname + window.location.search).toBe(
      '/course/CS-6200?utm_source=test',
    );

    const cards = Array.from(
      document.querySelectorAll('[data-compare-course]'),
    ).map((card) => card.getAttribute('data-compare-course'));
    expect(cards).toEqual(['CS-6200', 'CS-7641']);

    const rated = cardFor('CS-6200');
    expect(rated.getByText('12.5 h/wk')).toBeInTheDocument();
    expect(rated.getByText('4.0 / 5')).toBeInTheDocument();
    expect(rated.getByText('4.5 / 5')).toBeInTheDocument();
    expect(rated.getByText('10 reviews')).toBeInTheDocument();
    expect(rated.getByText('Fall 2026')).toBeInTheDocument();
    expect(
      rated.getByText('Spring 2027 · 2 sections listed'),
    ).toBeInTheDocument();
    expect(
      rated.getByText('Based on 2 reviews that reported course details.'),
    ).toBeInTheDocument();
    const ratedCard = document.querySelector('[data-compare-course="CS-6200"]');
    expect(
      ratedCard?.querySelector('[data-compare-metric="group-work"]')
        ?.textContent,
    ).toContain('1 yes · 1 no');
    expect(
      ratedCard?.querySelector('[data-compare-metric="writing-assignments"]')
        ?.textContent,
    ).toContain('2 yes · 0 no');
    expect(
      ratedCard?.querySelector('[data-compare-metric="exams-quizzes"]')
        ?.textContent,
    ).toContain('1 yes · 1 no');
    expect(
      ratedCard?.querySelector('[data-compare-metric="mandatory-readings"]')
        ?.textContent,
    ).toContain('0 yes · 2 no');
    expect(
      ratedCard?.querySelector(
        '[data-compare-metric="programming-assignments"]',
      )?.textContent,
    ).toContain('2 yes · 0 no');
    expect(
      ratedCard?.querySelector('[data-compare-metric="provided-dev-env"]')
        ?.textContent,
    ).toContain('1 yes · 1 no');
    expect(
      ratedCard?.querySelector(
        '[data-compare-metric="relevant-work-experience"]',
      )?.textContent,
    ).toContain('1 yes · 1 no');

    const missing = cardFor('CS-7641');
    expect(missing.getByText('8.0 h/wk')).toBeInTheDocument();
    expect(missing.getAllByText('Not reported').length).toBeGreaterThanOrEqual(
      2,
    );
    expect(missing.getByText('0 reviews')).toBeInTheDocument();
    expect(missing.getByText('Not listed in Spring 2027')).toBeInTheDocument();
    expect(
      missing.getByText('No course logistics reported yet.'),
    ).toBeInTheDocument();

    const total = document.querySelector(
      '[data-compare-workload-total]',
    ) as HTMLElement;
    expect(within(total).getByText('20.5 h/wk')).toBeInTheDocument();
    expect(total.textContent).toContain('2 of 2 compared courses');
    expect(total.textContent).toContain('not a prediction of your weekly load');
    expect(total.textContent).toContain(
      'does not guarantee they can be paired or offered together',
    );

    const share = screen.getByLabelText('Share link') as HTMLInputElement;
    expect(share.value).toBe(
      'http://localhost/course/CS-6200?compare=CS-6200,CS-7641',
    );
    expect(share.value).not.toContain('utm_source');
    expect(share.value).not.toContain('email');

    fireEvent.click(screen.getByRole('button', { name: 'Copy link' }));
    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledWith(
        'http://localhost/course/CS-6200?compare=CS-6200,CS-7641',
      );
    });
    await screen.findByText('Link copied.');
  });

  it('filters the picker by course code or name and reports no matches', () => {
    renderCompare();

    const search = screen.getByLabelText('Find a course by name or code');
    const picker = screen.getByLabelText('Add a course');

    fireEvent.change(search, { target: { value: 'comput' } });
    expect(picker).toHaveValue('CS-6250');

    fireEvent.change(search, { target: { value: '8803' } });
    expect(picker).toHaveValue('CS-8803-O04');

    fireEvent.change(search, { target: { value: 'Special' } });
    expect(picker).toHaveValue('CS-8803-O04');

    fireEvent.change(search, { target: { value: 'not a course' } });
    expect(picker).toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'Add to compare' }),
    ).toBeDisabled();
    expect(
      document.querySelector('[data-compare-no-matches]')?.textContent,
    ).toContain('No matching public courses');
  });

  it('closes through the panel close control', () => {
    const onClose = jest.fn();
    renderCompare({ onClose });

    fireEvent.click(screen.getByRole('button', { name: 'Close comparison' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('reports a failed clipboard write without hiding the selectable link', async () => {
    writeTextMock.mockRejectedValueOnce(new Error('denied'));
    renderCompare();

    fireEvent.click(screen.getByRole('button', { name: 'Copy link' }));

    await screen.findByText(
      'Copy failed. Select the link and copy it manually.',
    );
    expect(
      (screen.getByLabelText('Share link') as HTMLInputElement).value,
    ).toBe('http://localhost/course/CS-6200?compare=CS-6200,CS-7641');
  });

  it('clears copied feedback when the share changes via selection', async () => {
    renderCompare({
      initialSelection: ['CS-6200', 'CS-7641', 'CS-6250'],
    });

    fireEvent.click(screen.getByRole('button', { name: 'Copy link' }));
    await screen.findByText('Link copied.');
    expect(writeTextMock).toHaveBeenCalledWith(
      'http://localhost/course/CS-6200?compare=CS-6200,CS-7641,CS-6250',
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Remove CS-6250 from comparison' }),
    );
    await waitFor(() => {
      expect(document.querySelectorAll('[data-compare-course]')).toHaveLength(
        2,
      );
    });
    expect(screen.queryByText('Link copied.')).toBeNull();
    expect(
      (screen.getByLabelText('Share link') as HTMLInputElement).value,
    ).toBe('http://localhost/course/CS-6200?compare=CS-6200,CS-7641');
  });

  it('ignores a late copy completion after the share changes', async () => {
    const copyDeferred = Promise.withResolvers<void>();
    writeTextMock.mockImplementationOnce(() => copyDeferred.promise);
    renderCompare({
      initialSelection: ['CS-6200', 'CS-7641', 'CS-6250'],
    });

    fireEvent.click(screen.getByRole('button', { name: 'Copy link' }));
    expect(writeTextMock).toHaveBeenCalledWith(
      'http://localhost/course/CS-6200?compare=CS-6200,CS-7641,CS-6250',
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Remove CS-6250 from comparison' }),
    );
    await waitFor(() => {
      expect(document.querySelectorAll('[data-compare-course]')).toHaveLength(
        2,
      );
    });

    await act(async () => {
      copyDeferred.resolve();
      await Promise.resolve();
    });
    expect(screen.queryByText('Link copied.')).toBeNull();
    expect(
      screen.queryByText('Copy failed. Select the link and copy it manually.'),
    ).toBeNull();
  });

  it('does not let an older copy completion overwrite a newer result', async () => {
    const firstCopy = Promise.withResolvers<void>();
    const secondCopy = Promise.withResolvers<void>();
    writeTextMock
      .mockImplementationOnce(() => firstCopy.promise)
      .mockImplementationOnce(() => secondCopy.promise);
    renderCompare();
    const copyButton = screen.getByRole('button', { name: 'Copy link' });

    fireEvent.click(copyButton);
    fireEvent.click(copyButton);
    await act(async () => {
      secondCopy.resolve();
      await Promise.resolve();
    });
    await screen.findByText('Link copied.');

    await act(async () => {
      firstCopy.reject(new Error('late failure'));
      await Promise.resolve();
    });
    expect(screen.getByText('Link copied.')).toBeInTheDocument();
    expect(
      screen.queryByText('Copy failed. Select the link and copy it manually.'),
    ).toBeNull();
  });

  it('shows issues from malformed, duplicate, and retired initial IDs', () => {
    const issues = [
      {
        kind: 'duplicate' as const,
        token: 'CS-6200',
        message:
          '"CS-6200" was listed more than once; kept only its first position.',
      },
      {
        kind: 'retired' as const,
        token: 'CS-9999',
        message: '"CS-9999" is retired and was removed from the comparison.',
      },
    ];
    renderCompare({
      initialSelection: ['CS-6200', 'CS-7641'],
      initialIssues: issues,
    });

    const alert = document.querySelector(
      '[data-compare-issues]',
    ) as HTMLElement;
    expect(alert.textContent).toContain(issues[0].message);
    expect(alert.textContent).toContain(issues[1].message);
    expect(
      (screen.getByLabelText('Share link') as HTMLInputElement).value,
    ).toBe('http://localhost/course/CS-6200?compare=CS-6200,CS-7641');
  });

  it('adds through one batch request, keeps order, removes without refetch, and restores on reload', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => payloadFor(['CS-6200', 'CS-7641', 'CS-6250']),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    renderCompare();

    fireEvent.change(screen.getByLabelText('Add a course'), {
      target: { value: 'CS-6250' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add to compare' }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
    expect(fetchMock.mock.calls[0][0]).toBe(
      '/api/courses/compare?courses=CS-6200,CS-7641,CS-6250',
    );
    expect(window.location.search).toBe('');
    await waitFor(() => {
      expect(
        Array.from(document.querySelectorAll('[data-compare-course]')).map(
          (card) => card.getAttribute('data-compare-course'),
        ),
      ).toEqual(['CS-6200', 'CS-7641', 'CS-6250']);
    });
    expect(
      screen.getByRole('button', { name: 'Remove CS-6250 from comparison' }),
    ).toHaveFocus();
    expect(screen.queryByLabelText('Add a course')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add to compare' })).toBeNull();
    expect(document.querySelectorAll('[data-compare-max]')).toHaveLength(1);
    expect(document.querySelector('[data-compare-max]')?.textContent).toBe(
      'Comparing the maximum of 3 courses. Remove one to add another.',
    );
    expect(screen.queryByText(/All public courses/)).toBeNull();
    expect(screen.queryByText(/You can compare up to 3 courses/)).toBeNull();

    fireEvent.click(
      screen.getByRole('button', { name: 'Remove CS-7641 from comparison' }),
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(window.location.search).toBe('');
    expect(
      Array.from(document.querySelectorAll('[data-compare-course]')).map(
        (card) => card.getAttribute('data-compare-course'),
      ),
    ).toEqual(['CS-6200', 'CS-6250']);
    expect(
      within(
        document.querySelector('[data-compare-workload-total]') as HTMLElement,
      ).getByText('12.5 h/wk'),
    ).toBeInTheDocument();

    cleanup();
    fetchMock.mockClear();
    renderCompare({
      initialSelection: ['CS-6200', 'CS-6250'],
      initialCompare: payloadFor(['CS-6200', 'CS-6250']),
    });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(
      Array.from(document.querySelectorAll('[data-compare-course]')).map(
        (card) => card.getAttribute('data-compare-course'),
      ),
    ).toEqual(['CS-6200', 'CS-6250']);
  });

  it('pins the current course first and removes the last other course with focus returned to Add', () => {
    const fetchMock = jest.fn();
    global.fetch = fetchMock as unknown as typeof fetch;
    renderCompare({
      initialSelection: ['CS-6200', 'CS-7641'],
      initialCompare: payloadFor(['CS-6200', 'CS-7641']),
    });

    expect(
      screen.queryByRole('button', {
        name: 'Remove CS-6200 from comparison',
      }),
    ).toBeNull();
    expect(cardFor('CS-6200').getByText('This course')).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: 'Remove CS-7641 from comparison' }),
    );

    expect(window.location.pathname + window.location.search).toBe(
      '/course/CS-6200',
    );
    expect(
      Array.from(document.querySelectorAll('[data-compare-course]')).map(
        (card) => card.getAttribute('data-compare-course'),
      ),
    ).toEqual(['CS-6200']);
    expect(
      document.querySelector('[data-compare-hint]')?.textContent,
    ).toContain('Add one more course');
    expect(
      screen.getByRole('button', { name: 'Add to compare' }),
    ).toHaveFocus();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('shows one full-state message without a blank picker at three courses', () => {
    renderCompare({
      initialSelection: ['CS-6200', 'CS-6250', 'CS-7641'],
      initialCompare: payloadFor(['CS-6200', 'CS-6250', 'CS-7641']),
    });

    expect(document.querySelector('[data-compare-grid]')).toHaveAttribute(
      'data-compare-count',
      '3',
    );
    expect(screen.queryByLabelText('Add a course')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add to compare' })).toBeNull();
    expect(document.querySelectorAll('[data-compare-state]')).toHaveLength(1);
    expect(document.querySelector('[data-compare-max]')?.textContent).toBe(
      'Comparing the maximum of 3 courses. Remove one to add another.',
    );
    expect(screen.queryByText(/All public courses/)).toBeNull();
    expect(screen.queryByText(/You can compare up to 3 courses/)).toBeNull();
  });

  it('shows the all-public message when every available course is selected', () => {
    renderCompare({
      catalog: catalog.slice(0, 3),
      initialSelection: ['CS-6200', 'CS-6250', 'CS-7641'],
      initialCompare: payloadFor(['CS-6200', 'CS-6250', 'CS-7641']),
    });

    expect(document.querySelectorAll('[data-compare-state]')).toHaveLength(1);
    expect(document.querySelector('[data-compare-max]')?.textContent).toBe(
      'Comparing all 3 public courses. Remove one to change the selection.',
    );
  });

  it.each([
    {
      label: 'first other',
      selection: ['CS-6200', 'CS-6250', 'CS-7641'],
      remove: 'CS-6250',
      focus: 'CS-7641',
    },
    {
      label: 'last other',
      selection: ['CS-6200', 'CS-6250', 'CS-7641'],
      remove: 'CS-7641',
      focus: 'CS-6250',
    },
  ])(
    'restores visible focus to the neighbor after removing the $label comparison course',
    ({ selection, remove, focus }) => {
      renderCompare({
        initialSelection: selection,
        initialCompare: payloadFor(selection),
      });

      fireEvent.click(
        screen.getByRole('button', {
          name: `Remove ${remove} from comparison`,
        }),
      );

      expect(
        screen.getByRole('button', {
          name: `Remove ${focus} from comparison`,
        }),
      ).toHaveFocus();
    },
  );

  it('saves and removes shortlist entries in existing bookmarks without changing the comparison', async () => {
    window.localStorage.setItem(
      'omshub-bookmarks',
      JSON.stringify(['CS-7641', 'CS-7641', 'CS-6250']),
    );
    renderCompare();

    await waitFor(() => {
      expect(
        document.querySelector('[data-saved-count]')?.textContent,
      ).toContain('2 saved');
    });
    expect(
      screen.getByRole('button', { name: 'Remove CS-7641 from shortlist' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(
      screen.getByRole('button', { name: 'Save CS-6200 to shortlist' }),
    ).toHaveAttribute('aria-pressed', 'false');
    expect(
      screen.getByRole('button', {
        name: 'Add CS-6250 from saved shortlist to comparison',
      }),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: 'Save CS-6200 to shortlist' }),
    );
    expect(
      JSON.parse(window.localStorage.getItem('omshub-bookmarks') ?? '[]'),
    ).toEqual(['CS-7641', 'CS-6250', 'CS-6200']);
    expect(
      screen.getByRole('button', { name: 'Remove CS-6200 from shortlist' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(
      Array.from(document.querySelectorAll('[data-compare-course]')).map(
        (card) => card.getAttribute('data-compare-course'),
      ),
    ).toEqual(['CS-6200', 'CS-7641']);

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Remove CS-7641 from saved shortlist',
      }),
    );
    expect(
      JSON.parse(window.localStorage.getItem('omshub-bookmarks') ?? '[]'),
    ).toEqual(['CS-6250', 'CS-6200']);
    expect(
      screen.getByRole('button', { name: 'Save CS-7641 to shortlist' }),
    ).toHaveAttribute('aria-pressed', 'false');
    expect(
      Array.from(document.querySelectorAll('[data-compare-course]')).map(
        (card) => card.getAttribute('data-compare-course'),
      ),
    ).toEqual(['CS-6200', 'CS-7641']);
  });

  it('restores focus to the neighbor after removing saved items, including stale IDs, and Add when empty', async () => {
    window.localStorage.setItem(
      'omshub-bookmarks',
      JSON.stringify(['CS-7641', 'CS-9999', 'CS-6250']),
    );
    renderCompare({ initialSelection: ['CS-6200'] });

    const firstRemove = await screen.findByRole('button', {
      name: 'Remove CS-7641 from saved shortlist',
    });
    fireEvent.click(firstRemove);
    expect(
      await screen.findByRole('button', {
        name: 'Remove CS-9999 from saved shortlist',
      }),
    ).toHaveFocus();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Remove CS-9999 from saved shortlist',
      }),
    );
    expect(
      screen.getByRole('button', {
        name: 'Remove CS-6250 from saved shortlist',
      }),
    ).toHaveFocus();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Remove CS-6250 from saved shortlist',
      }),
    );
    expect(
      screen.getByRole('button', { name: 'Add to compare' }),
    ).toHaveFocus();
    expect(document.querySelector('[data-saved-empty]')).not.toBeNull();
    expect(document.querySelector('[data-saved-count]')?.textContent).toContain(
      '0 saved',
    );
  });

  it('does not steal focus on initial load or a saved-shortlist background update', async () => {
    window.localStorage.setItem(
      'omshub-bookmarks',
      JSON.stringify(['CS-6200']),
    );
    renderCompare();

    await waitFor(() => {
      expect(
        document.querySelector('[data-saved-course="CS-6200"]'),
      ).not.toBeNull();
    });
    expect(document.activeElement).toBe(document.body);

    const copy = screen.getByRole('button', { name: 'Copy link' });
    copy.focus();
    expect(copy).toHaveFocus();

    window.localStorage.setItem(
      'omshub-bookmarks',
      JSON.stringify(['CS-6250']),
    );
    fireEvent(window, new StorageEvent('storage', { key: 'omshub-bookmarks' }));

    await waitFor(() => {
      expect(
        document.querySelector('[data-saved-course="CS-6250"]'),
      ).not.toBeNull();
    });
    expect(copy).toHaveFocus();
  });

  it('falls back to the full-state message if Add is unavailable after the last saved item is removed', async () => {
    window.localStorage.setItem(
      'omshub-bookmarks',
      JSON.stringify(['CS-6250']),
    );
    renderCompare({
      initialSelection: ['CS-6200', 'CS-6250', 'CS-7641'],
      initialCompare: payloadFor(['CS-6200', 'CS-6250', 'CS-7641']),
    });

    await waitFor(() => {
      expect(
        screen.getByRole('button', {
          name: 'Remove CS-6250 from saved shortlist',
        }),
      ).toBeInTheDocument();
    });
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Remove CS-6250 from saved shortlist',
      }),
    );

    expect(document.querySelector('[data-compare-max]')).toHaveFocus();
  });

  it('appends a saved course to the ordered comparison and keeps the recipient list intact on shared links', async () => {
    window.localStorage.setItem(
      'omshub-bookmarks',
      JSON.stringify(['CS-6250']),
    );
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => payloadFor(['CS-6200', 'CS-7641', 'CS-6250']),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    renderCompare();

    await waitFor(() => {
      expect(
        screen.getByRole('button', {
          name: 'Add CS-6250 from saved shortlist to comparison',
        }),
      ).toBeInTheDocument();
    });
    expect(
      JSON.parse(window.localStorage.getItem('omshub-bookmarks') ?? '[]'),
    ).toEqual(['CS-6250']);
    expect(
      Array.from(document.querySelectorAll('[data-compare-course]')).map(
        (card) => card.getAttribute('data-compare-course'),
      ),
    ).toEqual(['CS-6200', 'CS-7641']);

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Add CS-6250 from saved shortlist to comparison',
      }),
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/courses/compare?courses=CS-6200,CS-7641,CS-6250',
        expect.any(Object),
      );
    });
    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Remove CS-6250 from comparison' }),
      ).toHaveFocus();
    });
    expect(window.location.search).toBe('');
    expect(
      JSON.parse(window.localStorage.getItem('omshub-bookmarks') ?? '[]'),
    ).toEqual(['CS-6250']);
    await waitFor(() => {
      expect(
        Array.from(document.querySelectorAll('[data-compare-course]')).map(
          (card) => card.getAttribute('data-compare-course'),
        ),
      ).toEqual(['CS-6200', 'CS-7641', 'CS-6250']);
    });
  });

  it('falls back to in-memory bookmarks and reports unavailable storage', async () => {
    jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('storage blocked');
    });
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('storage blocked');
    });
    renderCompare();

    await waitFor(() => {
      expect(
        document.querySelector('[data-saved-storage-unavailable]'),
      ).not.toBeNull();
    });
    expect(document.querySelector('[data-saved-empty]')).not.toBeNull();

    fireEvent.click(
      screen.getByRole('button', { name: 'Save CS-6200 to shortlist' }),
    );

    expect(
      screen.getByRole('button', { name: 'Remove CS-6200 from shortlist' }),
    ).toHaveAttribute('aria-pressed', 'true');
    await waitFor(() => {
      expect(
        document.querySelector('[data-saved-course="CS-6200"]'),
      ).not.toBeNull();
    });
    expect(document.querySelector('[data-saved-count]')?.textContent).toContain(
      '1 saved',
    );
  });

  it('shows unavailable review fields without zeroing stats or schedule', () => {
    renderCompare({
      initialSelection: ['CS-6200'],
      initialCompare: payloadFor(['CS-6200'], {
        reviewDataAvailable: false,
        courses: [
          {
            ...rows['CS-6200'],
            latestReviewTerm: null,
            logistics: null,
          },
        ],
      }),
    });

    const card = cardFor('CS-6200');
    expect(card.getByText('12.5 h/wk')).toBeInTheDocument();
    expect(card.getByText('10 reviews')).toBeInTheDocument();
    expect(
      card.getByText('Spring 2027 · 2 sections listed'),
    ).toBeInTheDocument();
    expect(card.getByText('Unavailable')).toBeInTheDocument();
    expect(
      card.getByText('Reported logistics unavailable.'),
    ).toBeInTheDocument();
    expect(card.queryByText('Not reported')).toBeNull();
    expect(card.queryByText('No course logistics reported yet.')).toBeNull();
  });

  it('keeps stats and latest term when only logistics are unavailable', () => {
    renderCompare({
      initialSelection: ['CS-6200', 'CS-7641'],
      initialCompare: payloadFor(['CS-6200', 'CS-7641'], {
        courses: [
          {
            ...rows['CS-6200'],
            latestReviewTerm: { year: 2026, semester: 'fa' },
            logistics: null,
          },
          { ...rows['CS-7641'], logistics: emptyLogistics },
        ],
      }),
    });

    const unavailable = cardFor('CS-6200');
    expect(unavailable.getByText('12.5 h/wk')).toBeInTheDocument();
    expect(unavailable.getByText('10 reviews')).toBeInTheDocument();
    expect(unavailable.getByText('Fall 2026')).toBeInTheDocument();
    expect(
      unavailable.getByText('Reported logistics unavailable.'),
    ).toBeInTheDocument();
    expect(
      unavailable.queryByText('No course logistics reported yet.'),
    ).toBeNull();

    const noReports = cardFor('CS-7641');
    expect(noReports.getByText('8.0 h/wk')).toBeInTheDocument();
    expect(
      noReports.getByText('No course logistics reported yet.'),
    ).toBeInTheDocument();
    expect(noReports.queryByText('Reported logistics unavailable.')).toBeNull();
  });
  it('labels unavailable sources and never turns missing metrics into zero', async () => {
    renderCompare({
      initialSelection: ['CS-6200'],
      initialCompare: {
        ...payloadFor(['CS-6200']),
        statsAvailable: false,
        reviewDataAvailable: false,
        schedule: null,
        courses: [
          {
            ...rows['CS-6200'],
            workload: null,
            difficulty: null,
            rating: null,
            reviewCount: null,
            latestReviewTerm: null,
            scheduleSectionCount: null,
            logistics: null,
          },
        ],
      },
    });

    const card = cardFor('CS-6200');
    expect(card.getAllByText('Unavailable').length).toBeGreaterThanOrEqual(5);
    expect(card.getByText('Schedule unavailable')).toBeInTheDocument();
    expect(
      card.getByText('Reported logistics unavailable.'),
    ).toBeInTheDocument();
    expect(card.queryByText('0.0 h/wk')).toBeNull();
    const total = document.querySelector(
      '[data-compare-workload-total]',
    ) as HTMLElement;
    expect(within(total).getByText('Unavailable')).toBeInTheDocument();
    expect(document.querySelector('[data-workload-total]')?.textContent).toBe(
      'Unavailable',
    );
  });

  it('labels a partial workload total when some courses are missing workload', () => {
    renderCompare({
      initialSelection: ['CS-6200', 'CS-7641'],
      initialCompare: payloadFor(['CS-6200', 'CS-7641'], {
        courses: [
          { ...rows['CS-6200'], workload: 12.5 },
          { ...rows['CS-7641'], workload: null, reviewCount: null },
        ],
      }),
    });

    const total = document.querySelector(
      '[data-compare-workload-total]',
    ) as HTMLElement;
    expect(within(total).getByText('12.5 h/wk')).toBeInTheDocument();
    expect(total.textContent).toContain('1 of 2 compared courses');
    const missingCard = document.querySelector(
      '[data-compare-course="CS-7641"]',
    );
    expect(
      missingCard?.querySelector('[data-compare-metric="workload"]')
        ?.textContent,
    ).toContain('Not reported');
    expect(
      missingCard?.querySelector('[data-compare-metric="review-count"]')
        ?.textContent,
    ).toContain('Not reported');
  });

  it('keeps zero workload distinct from a missing average in the total', () => {
    renderCompare({
      initialSelection: ['CS-6200', 'CS-7641'],
      initialCompare: payloadFor(['CS-6200', 'CS-7641'], {
        courses: [
          { ...rows['CS-6200'], workload: 0 },
          { ...rows['CS-7641'], workload: null },
        ],
      }),
    });

    const zeroCard = cardFor('CS-6200');
    expect(zeroCard.getByText('0.0 h/wk')).toBeInTheDocument();
    const missingCard = document.querySelector(
      '[data-compare-course="CS-7641"] [data-compare-metric="workload"]',
    );
    expect(missingCard?.textContent).toContain('Not reported');
    const total = document.querySelector(
      '[data-compare-workload-total]',
    ) as HTMLElement;
    expect(within(total).getByText('0.0 h/wk')).toBeInTheDocument();
    expect(total.textContent).toContain('1 of 2 compared courses');
    expect(total.textContent).toContain(
      'Courses without a reported average are not counted',
    );
  });

  it('shows Not reported when no compared course has a workload average', () => {
    renderCompare({
      initialSelection: ['CS-6200', 'CS-7641'],
      initialCompare: payloadFor(['CS-6200', 'CS-7641'], {
        courses: [
          { ...rows['CS-6200'], workload: null },
          { ...rows['CS-7641'], workload: null },
        ],
      }),
    });

    const total = document.querySelector(
      '[data-compare-workload-total]',
    ) as HTMLElement;
    expect(within(total).getByText('Not reported')).toBeInTheDocument();
    expect(total.textContent).toContain(
      'None of the compared courses reports an average workload',
    );
  });

  it('shows an error for a failed batch request and retries the current selection', async () => {
    const fetchMock = jest
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => payloadFor(['CS-6200', 'CS-7641', 'CS-6250']),
      });
    global.fetch = fetchMock as unknown as typeof fetch;
    renderCompare();

    fireEvent.change(screen.getByLabelText('Add a course'), {
      target: { value: 'CS-6250' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add to compare' }));

    await waitFor(() => {
      expect(document.querySelector('[data-compare-error]')).not.toBeNull();
    });
    expect(window.location.search).toBe('');

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() => {
      expect(
        document.querySelector('[data-compare-course="CS-6250"]'),
      ).not.toBeNull();
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('rejects a malformed batch response instead of rendering partial data', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ courses: 'bad' }),
    }) as unknown as typeof fetch;
    renderCompare();

    fireEvent.change(screen.getByLabelText('Add a course'), {
      target: { value: 'CS-6250' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add to compare' }));

    await waitFor(() => {
      expect(document.querySelector('[data-compare-error]')).not.toBeNull();
    });
    expect(document.querySelectorAll('[data-compare-course]')).toHaveLength(0);
  });

  it('reports an unavailable catalog without rendering a blank picker', async () => {
    const fetchMock = jest.fn();
    global.fetch = fetchMock as unknown as typeof fetch;

    render(
      <MantineProvider>
        <CourseCompare
          anchorCourseId='CS-6200'
          onClose={jest.fn()}
          catalog={[]}
          catalogAvailable={false}
          catalogLoading={false}
          selection={['CS-6200']}
          onSelectionChange={jest.fn()}
          initialCompare={null}
        />
      </MantineProvider>,
    );

    expect(await screen.findByText('Course catalog unavailable')).toBeVisible();
    expect(
      document.querySelector('[data-compare-catalog-unavailable]'),
    ).not.toBeNull();
    expect(document.querySelector('[data-compare-course]')).toBeNull();
    expect(screen.queryByLabelText('Add a course')).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('requests only the controlled selection and never writes the URL', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => payloadFor(['CS-7641', 'CS-6200']),
    });
    global.fetch = fetchMock as unknown as typeof fetch;
    window.history.replaceState(
      null,
      '',
      '/course/CS-7641?compare=CS-7641,CS-6200,CS-9999',
    );

    render(
      <MantineProvider>
        <CourseCompare
          anchorCourseId='CS-7641'
          onClose={jest.fn()}
          catalog={catalog}
          selection={['CS-7641', 'CS-6200']}
          onSelectionChange={jest.fn()}
        />
      </MantineProvider>,
    );

    await waitFor(() => {
      expect(
        document.querySelector('[data-compare-course="CS-7641"]'),
      ).not.toBeNull();
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe(
      '/api/courses/compare?courses=CS-7641,CS-6200',
    );
    expect(
      Array.from(document.querySelectorAll('[data-compare-course]')).map(
        (card) => card.getAttribute('data-compare-course'),
      ),
    ).toEqual(['CS-7641', 'CS-6200']);
    expect(window.location.pathname + window.location.search).toBe(
      '/course/CS-7641?compare=CS-7641,CS-6200,CS-9999',
    );
  });
});
