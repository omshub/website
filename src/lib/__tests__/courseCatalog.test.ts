import { getCourseCatalog, resetCourseDataForTests } from '../courseData';

const originalFetch = global.fetch;
const fetchMock = jest.fn();

function response(status: number, data: unknown): Response {
  return {
    status,
    ok: status >= 200 && status < 300,
    json: async () => data,
  } as Response;
}

beforeEach(() => {
  resetCourseDataForTests();
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

afterEach(() => {
  global.fetch = originalFetch;
  resetCourseDataForTests();
});

it('lets an aborted catalog waiter leave without cancelling the shared request', async () => {
  const catalog = { 'CS-6200': { name: 'Operating Systems' } };
  const deferred = Promise.withResolvers<Response>();
  fetchMock.mockImplementationOnce(() => deferred.promise);
  const controller = new AbortController();
  const abortedWaiter = getCourseCatalog({ signal: controller.signal });
  const waitingWaiter = getCourseCatalog();

  controller.abort();
  await expect(abortedWaiter).rejects.toMatchObject({ name: 'AbortError' });
  deferred.resolve(response(200, catalog));
  await expect(waitingWaiter).resolves.toEqual(catalog);
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it('force refreshes the catalog past the cache and updates it', async () => {
  const firstCatalog = { 'CS-6200': { name: 'Operating Systems' } };
  const nextCatalog = {
    'CS-6200': { name: 'Operating Systems' },
    'CS-6250': { name: 'Networks' },
  };
  fetchMock.mockResolvedValueOnce(response(200, firstCatalog));
  await expect(getCourseCatalog()).resolves.toEqual(firstCatalog);

  fetchMock.mockResolvedValueOnce(response(200, nextCatalog));
  await expect(getCourseCatalog({ force: true })).resolves.toEqual(nextCatalog);
  await expect(getCourseCatalog()).resolves.toEqual(nextCatalog);
  expect(fetchMock).toHaveBeenCalledTimes(2);
});
