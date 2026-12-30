import { redirect } from 'next/navigation';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadLegacyCompareSelection } from '@/lib/compareDataServer';
import ComparePage, { metadata } from './page';

jest.mock('next/navigation', () => ({
  redirect: jest.fn((url: string) => {
    throw new Error(`redirect:${url}`);
  }),
}));
jest.mock('@/lib/compareDataServer', () => ({
  loadLegacyCompareSelection: jest.fn(),
}));
jest.mock('./LegacyCompareRedirect', () => ({
  __esModule: true,
  default: ({ courses }: { courses: unknown }) => (
    <div data-legacy-browser>{JSON.stringify(courses)}</div>
  ),
}));

const mockedLoad = jest.mocked(loadLegacyCompareSelection);
const mockedRedirect = jest.mocked(redirect);

function renderPage(params: Record<string, string | string[] | undefined>) {
  return ComparePage({ searchParams: Promise.resolve(params) });
}

beforeEach(() => {
  mockedLoad.mockReset();
  mockedRedirect.mockClear();
});

describe('legacy compare route', () => {
  it('keeps the compatibility redirect out of search indexes', () => {
    expect(metadata.robots).toEqual({ index: false, follow: true });
  });

  it('redirects a valid legacy selection to the same ordered in-page comparison', async () => {
    mockedLoad.mockResolvedValueOnce({
      ids: ['CS-7641', 'CS-6200'],
      issues: [],
    });

    await expect(
      renderPage({
        courses: 'CS-7641,CS-6200',
        email: 'visitor@example.com',
      }),
    ).rejects.toThrow('redirect:/course/CS-7641?compare=CS-7641,CS-6200');
    expect(mockedLoad).toHaveBeenCalledTimes(1);
    expect(mockedLoad).toHaveBeenCalledWith('CS-7641,CS-6200');
    expect(mockedRedirect).toHaveBeenCalledWith(
      '/course/CS-7641?compare=CS-7641,CS-6200',
    );
  });

  it('lands bare, empty, and invalid-only legacy links on the course catalog', async () => {
    for (const params of [{}, { courses: '' }, { courses: 'CS-9999' }]) {
      mockedLoad.mockResolvedValueOnce({ ids: [], issues: [] });
      await expect(renderPage(params)).rejects.toThrow('redirect:/course');
    }
    expect(mockedLoad).toHaveBeenNthCalledWith(1, null);
    expect(mockedLoad).toHaveBeenNthCalledWith(2, '');
    expect(mockedLoad).toHaveBeenNthCalledWith(3, 'CS-9999');
    expect(mockedRedirect).toHaveBeenCalledTimes(3);
    expect(mockedRedirect).toHaveBeenLastCalledWith('/course');
  });

  it('falls back to the catalog when the public catalog is unavailable', async () => {
    mockedLoad.mockResolvedValueOnce(null);

    await expect(renderPage({ courses: 'CS-6200' })).rejects.toThrow(
      'redirect:/course',
    );
  });

  it('resolves browser-mode legacy links in the client without the server catalog reader', async () => {
    jest.replaceProperty(process, 'env', {
      ...process.env,
      browserCourseData: 'true',
    });
    try {
      const html = renderToStaticMarkup(
        await ComparePage({
          searchParams: Promise.resolve({ courses: 'CS-7641,CS-6200' }),
        }),
      );
      expect(html).toContain('CS-7641,CS-6200');
      expect(mockedLoad).not.toHaveBeenCalled();
      expect(mockedRedirect).not.toHaveBeenCalled();
    } finally {
      jest.restoreAllMocks();
    }
  });
});
