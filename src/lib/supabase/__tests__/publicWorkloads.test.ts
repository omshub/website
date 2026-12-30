/** @jest-environment node */
import { getPublicWorkloads } from '../publicReviews';

const fetchPage = jest.fn();

beforeEach(() => {
  jest.replaceProperty(process, 'env', {
    ...process.env,
    NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1',
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'test',
  });
  jest.spyOn(global, 'fetch').mockImplementation(fetchPage.mockReset());
});

afterEach(() => jest.restoreAllMocks());

function page(rows: object[], total: number | '*', offset = 0) {
  const range = rows.length ? `${offset}-${offset + rows.length - 1}` : '*';
  return Response.json(
    rows.map((row, id) => ({ id: String(id).padStart(4, '0'), ...row })),
    {
      headers: { 'content-range': `${range}/${total}` },
    },
  );
}

const report = { semester: 'sp', year: 2024, workload: 0 };

it('counts identical reports once per row across capped course reads', async () => {
  const rows = Array(21).fill(report);
  fetchPage.mockResolvedValueOnce(page(rows, 24)).mockResolvedValueOnce(
    page(
      [
        { ...report, id: '0021' },
        { ...report, id: '0022', semester: 'sm', workload: 10.5 },
        { id: '0023', semester: 'fa', year: 2014, workload: 168 },
      ],
      3,
    ),
  );
  await expect(getPublicWorkloads('CS-6250')).resolves.toEqual({
    [2024 * 3]: [[0, 22]],
    [2024 * 3 + 1]: [[10.5, 1]],
    [2014 * 3 + 2]: [[168, 1]],
  });
  expect(fetchPage).toHaveBeenCalledTimes(2);
  for (const [i, [url, init]] of fetchPage.mock.calls.entries()) {
    const { pathname, searchParams } = new URL(url);
    expect(pathname).toBe('/rest/v1/reviews');
    expect(searchParams.get('select')).toBe('id,year,semester,workload');
    expect(searchParams.get('course_id')).toBe('eq.CS-6250');
    expect(searchParams.get('order')).toBe('id.asc');
    expect(searchParams.get('id')).toBe(i === 0 ? null : 'gt.0020');
    expect(init.next.tags).toEqual(['reviews:course:CS-6250']);
  }
});

it('omits invalid and missing reports without assigning zero or a submission date', async () => {
  const rows = [
    ...[null, -1, 169, '4'].map((workload) => ({ ...report, workload })),
    ...[null, 2024.5, 12345].map((year) => ({ ...report, year })),
    { ...report, semester: 'spring' },
    { ...report, year: null, created_at: '2025-01-05' },
    {
      ...report,
      workload: 23,
      body: 'private',
      reviewer_id: 'hidden',
      id: '0009',
      created_at: '2025-01-05',
    },
    report,
  ];
  fetchPage.mockResolvedValueOnce(page(rows, rows.length));
  await expect(getPublicWorkloads('CS-6250')).resolves.toEqual({
    [2024 * 3]: [
      [0, 1],
      [23, 1],
    ],
  });
});

it('loads 501 rows in one counted request when the server permits it', async () => {
  fetchPage.mockResolvedValueOnce(page(Array(501).fill(report), 501));
  await expect(getPublicWorkloads('CS-6250')).resolves.toEqual({
    [2024 * 3]: [[0, 501]],
  });
  expect(fetchPage).toHaveBeenCalledTimes(1);
});

it('rejects unknown counts, inconsistent ranges and duplicate row keys', async () => {
  for (const response of [
    page([report], '*'),
    page([report], 1, 1),
    page([report, { ...report, id: '0000' }], 2),
    Response.json([{ ...report, id: '0000' }], {
      headers: { 'content-range': '0-1/2' },
    }),
  ]) {
    fetchPage.mockResolvedValueOnce(response);
    await expect(getPublicWorkloads('CS-6250')).rejects.toThrow();
  }
});

it('rejects a replay even if the remaining count is correct', async () => {
  fetchPage
    .mockResolvedValueOnce(page([report], 2))
    .mockResolvedValueOnce(page([report], 1));
  await expect(getPublicWorkloads('CS-6250')).rejects.toThrow();
});

it('rejects a repeated page with the original count', async () => {
  fetchPage
    .mockResolvedValueOnce(page([report], 2))
    .mockResolvedValueOnce(page([report], 2));
  await expect(getPublicWorkloads('CS-6250')).rejects.toThrow();
});

it('counts every valid row across a thousand-row boundary', async () => {
  fetchPage
    .mockResolvedValueOnce(page(Array(1000).fill(report), 1001))
    .mockResolvedValueOnce(page([{ ...report, id: '1000' }], 1));
  await expect(getPublicWorkloads('CS-6250')).resolves.toEqual({
    [2024 * 3]: [[0, 1001]],
  });
});

it('rejects a shift that replaces the last row with a new first row', async () => {
  const rows = Array.from({ length: 501 }, (_, i) => ({
    ...report,
    id: String(i + 1).padStart(4, '0'),
  }));
  fetchPage
    .mockResolvedValueOnce(page(rows.slice(0, 500), 501))
    .mockImplementationOnce((url) => {
      const params = new URL(url).searchParams;
      const shifted = [{ ...report, id: '0000' }, ...rows.slice(0, -1)];
      const after = params.get('id')?.slice(3) ?? '';
      const remaining = shifted.filter(({ id }) => id > after);
      const offset = Number(params.get('offset'));
      return Promise.resolve(
        page(remaining.slice(offset), remaining.length, offset),
      );
    });
  await expect(getPublicWorkloads('CS-6250')).rejects.toThrow();
});

it('distinguishes no reports from a partial or failed query', async () => {
  fetchPage.mockResolvedValueOnce(page([], 0));
  await expect(getPublicWorkloads('CS-6250')).resolves.toEqual({});
  for (const incomplete of [
    page([], 2),
    page([report], 3, 1),
    Response.json([]),
    new Response(null, { status: 403 }),
  ]) {
    fetchPage
      .mockResolvedValueOnce(page([report], 2))
      .mockResolvedValueOnce(incomplete);
    await expect(getPublicWorkloads('CS-6250')).rejects.toThrow();
  }
});
