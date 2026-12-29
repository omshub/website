/** @jest-environment node */

import { createClient } from '@supabase/supabase-js';
import { NextRequest } from 'next/server';
import { proxy } from '../../../../proxy';
import { createClient as createServerClient } from '@/lib/supabase/server';
import { updateSession } from '@/lib/supabase/proxy';
import type { Database } from '@/lib/supabase/database.types';
import {
  createPlan,
  deletePlan,
  listPlans,
  openPlan,
  PlanError,
  renamePlan,
  updatePlan,
} from '../../../planner/profile';
import { POST } from './route';

const origin = 'https://example.org';
const owner = '00000000-0000-4000-8000-000000000001';
const other = '00000000-0000-4000-8000-000000000002';
const id = '10000000-0000-4000-8000-000000000001';
const plan = {
  program: 'cs',
  track: 'systems',
  items: [{ courseId: 'CS-6200', term: '202702', completed: true }],
  shortlist: ['CS-6515'],
  target: 15,
} as const;
const summary = {
  id,
  name: 'Two years',
  revision: 1,
  updatedAt: '2027-01-01T00:00:00Z',
};
const row = {
  id,
  name: summary.name,
  revision: 1,
  updated_at: summary.updatedAt,
  plan,
};
const mockClaims = jest.fn();
const database = jest.fn<Promise<Response>, [Request]>();
const mockDb = createClient<Database>('https://database.invalid', 'test', {
  global: { fetch: (url, options) => database(new Request(url, options)) },
});

jest.mock('@/lib/supabase/proxy', () => ({ updateSession: jest.fn() }));
jest.mock('@/lib/supabase/server', () => ({
  createClient: jest.fn(() => ({
    auth: { getClaims: mockClaims },
    from: mockDb.from.bind(mockDb),
  })),
}));

function send(body: string, headers: Record<string, string> = {}) {
  return POST(
    new Request(`${origin}/api/user/plans`, {
      method: 'POST',
      headers: {
        origin,
        'content-type': 'application/json',
        'x-expected-user': owner,
        ...headers,
      },
      body,
    }),
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.replaceProperty(process, 'env', {
    ...process.env,
    VERCEL: '1',
    VERCEL_ENV: 'production',
    VERCEL_TARGET_ENV: 'production',
    PRIVATE_PLANS_ENABLED: 'true',
    NEXT_PUBLIC_SUPABASE_URL: 'https://account.invalid',
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'synthetic',
  });
  database.mockReset();
  mockClaims.mockResolvedValue({
    data: { claims: { sub: owner, is_anonymous: false } },
  });
  jest.spyOn(global, 'fetch').mockImplementation(async (path, options) => {
    const headers = new Headers(options?.headers);
    headers.set('origin', origin);
    const response = await POST(
      new Request(`${origin}${path}`, { ...options, headers }),
    );
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    return response;
  });
});

afterEach(() => jest.restoreAllMocks());

it.each([
  { environment: 'preview', signedIn: true },
  { environment: 'preview', signedIn: false },
  { environment: 'production', signedIn: true },
  { environment: 'production', signedIn: false },
])(
  'blocks all private operations before auth in opted-in preview or default production: %j',
  async ({ environment, signedIn }) => {
    process.env.VERCEL_ENV = environment;
    process.env.VERCEL_TARGET_ENV = environment;
    if (environment === 'production') delete process.env.PRIVATE_PLANS_ENABLED;
    if (!signedIn) mockClaims.mockResolvedValue({ data: null });
    const headers: Record<string, string> = { 'x-vercel-env': 'production' };
    if (signedIn) headers.cookie = 'sb-test-auth-token=synthetic';
    for (const body of [
      { action: 'list' },
      { action: 'open', id },
      { action: 'create', name: 'Copy', plan },
      { action: 'update', id, revision: 1, plan },
      { action: 'rename', id, revision: 1, name: 'New' },
      { action: 'delete', id, revision: 1 },
    ]) {
      const request = new NextRequest(`${origin}/api/user/plans`, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
      });
      const blocked = await proxy(request);
      expect(blocked.status).toBe(503);
      expect(blocked.headers.get('cache-control')).toBe('private, no-store');
      const result = await send(JSON.stringify(body), headers);
      expect(result.status).toBe(503);
      expect(result.headers.get('cache-control')).toBe('private, no-store');
    }
    expect(updateSession).not.toHaveBeenCalled();
    expect(createServerClient).not.toHaveBeenCalled();
    expect(database).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  },
);

it.each([
  {},
  { VERCEL: '1' },
  { VERCEL_ENV: 'production' },
  { VERCEL: '1', VERCEL_ENV: 'production', PRIVATE_PLANS_ENABLED: 'false' },
  { VERCEL: '1', VERCEL_ENV: 'production', PRIVATE_PLANS_ENABLED: '1' },
  { VERCEL: '1', VERCEL_ENV: 'staging' },
  { VERCEL: '1', VERCEL_ENV: 'production', VERCEL_TARGET_ENV: 'preview' },
  { NODE_ENV: 'development', OMSHUB_LOCAL_DATA: '1' },
  {
    NODE_ENV: 'production',
    OMSHUB_LOCAL_DATA: '1',
    NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54996',
  },
  {
    NODE_ENV: 'development',
    OMSHUB_LOCAL_DATA: '1',
    NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54996',
    VERCEL_ENV: 'preview',
  },
] as const)(
  'fails closed without both production metadata and explicit opt-in %j',
  async (env) => {
    jest.replaceProperty(process, 'env', {
      NODE_ENV: 'production',
      PRIVATE_PLANS_ENABLED: 'true',
      NEXT_PUBLIC_SUPABASE_URL: 'https://account.invalid',
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'synthetic',
      ...env,
    });
    expect((await send(JSON.stringify({ action: 'list' }))).status).toBe(503);
    expect(createServerClient).not.toHaveBeenCalled();
  },
);

it('allows explicit development with a synthetic loopback backend', async () => {
  jest.replaceProperty(process, 'env', {
    NODE_ENV: 'development',
    OMSHUB_LOCAL_DATA: '1',
    NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54996',
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'synthetic',
  });
  database.mockResolvedValueOnce(Response.json([row]));
  await expect(listPlans(owner)).resolves.toEqual([summary]);
});

it('leaves other preview account routes with their original auth handler', async () => {
  process.env.VERCEL_ENV = 'preview';
  const request = new NextRequest(`${origin}/api/user/reviews`);
  await proxy(request);
  expect(updateSession).toHaveBeenCalledWith(request);
});

it('creates, lists summaries and reopens a canonical private plan', async () => {
  database
    .mockResolvedValueOnce(Response.json(row))
    .mockResolvedValueOnce(Response.json([row]))
    .mockResolvedValueOnce(Response.json([row]));
  const created = await createPlan(owner, '  Two years ', {
    ...plan,
    shortlist: ['CS-8803-GA'],
  });
  expect(created).toEqual({ ...summary, plan });
  await expect(listPlans(owner)).resolves.toEqual([summary]);
  await expect(openPlan(owner, created.id)).resolves.toEqual(created);
  const [insert, list, open] = database.mock.calls.map(([request]) => request);
  expect(insert.method).toBe('POST');
  await expect(insert.json()).resolves.toEqual({ name: summary.name, plan });
  expect(
    new URL(list.url).searchParams.get('select')?.split(','),
  ).not.toContain('plan');
  expect(new URL(open.url).searchParams.get('id')).toBe(`eq.${id}`);
  for (const request of [list, open]) {
    expect(new URL(request.url).searchParams.get('owner_id')).toBe(
      `eq.${owner}`,
    );
  }
  for (const [path] of jest.mocked(fetch).mock.calls)
    expect(path).toBe('/api/user/plans');
});

it('saves, renames and deletes exactly the opened revision', async () => {
  const updated = { ...plan, target: 20 };
  database
    .mockResolvedValueOnce(
      Response.json([{ ...row, plan: updated, revision: 2 }]),
    )
    .mockResolvedValueOnce(
      Response.json([{ ...row, plan: updated, name: 'Summer', revision: 3 }]),
    )
    .mockResolvedValueOnce(Response.json([{ id }]));
  const next = await updatePlan(owner, id, 1, updated);
  const renamed = await renamePlan(owner, id, next.revision, 'Summer');
  expect(renamed).toEqual({
    ...summary,
    plan: updated,
    revision: 3,
    name: 'Summer',
  });
  await expect(
    deletePlan(owner, id, renamed.revision),
  ).resolves.toBeUndefined();
  const requests = database.mock.calls.map(([request]) => request);
  expect(requests.map((r) => r.method)).toEqual(['PATCH', 'PATCH', 'DELETE']);
  await expect(requests[0].json()).resolves.toEqual({ plan: updated });
  await expect(requests[1].json()).resolves.toEqual({ name: 'Summer' });
  requests.forEach((request, i) => {
    const params = new URL(request.url).searchParams;
    expect(params.get('revision')).toBe(`eq.${i + 1}`);
    expect(params.get('owner_id')).toBe(`eq.${owner}`);
    expect(params.get('id')).toBe(`eq.${id}`);
  });
});

it.each([
  ['update', () => updatePlan(owner, id, 1, plan)],
  ['rename', () => renamePlan(owner, id, 1, 'Fall')],
  ['delete', () => deletePlan(owner, id, 1)],
] as const)(
  'distinguishes stale, inaccessible and denied %s when no row changed',
  async (_, mutate) => {
    for (const [revision, status] of [
      [2, 409],
      [0, 404],
      [1, 403],
    ]) {
      database
        .mockResolvedValueOnce(Response.json([]))
        .mockResolvedValueOnce(Response.json(revision ? [{ revision }] : []));
      await expect(mutate()).rejects.toMatchObject({ status });
      const [lookup] = database.mock.calls.at(-1)!;
      expect(new URL(lookup.url).searchParams.get('owner_id')).toBe(
        `eq.${owner}`,
      );
    }
  },
);

it('does not reveal a missing or foreign plan, or serve invalid stored data', async () => {
  database
    .mockResolvedValueOnce(Response.json([]))
    .mockResolvedValueOnce(
      Response.json([{ ...row, plan: { account: other } }]),
    );
  await expect(openPlan(owner, id)).rejects.toMatchObject({ status: 404 });
  await expect(openPlan(owner, id)).rejects.toMatchObject({ status: 500 });
});

it.each([null, {}, { sub: owner }, { sub: owner, is_anonymous: true }])(
  'denies missing, invalid and anonymous claims %j',
  async (claims) => {
    mockClaims.mockResolvedValue({ data: { claims } });
    await expect(listPlans(owner)).rejects.toMatchObject({ status: 401 });
    expect(database).not.toHaveBeenCalled();
  },
);

it.each([
  ['PGRST205', 404],
  ['42P01', 404],
  ['PGRST204', 400],
  ['42703', 400],
] as const)(
  'treats absent plan storage (%s) as unavailable, not a deleted plan',
  async (code, status) => {
    database.mockImplementation(async () =>
      Response.json({ code, message: 'planner_plans' }, { status }),
    );
    await expect(listPlans(owner)).rejects.toMatchObject({ status: 503 });
    await expect(openPlan(owner, id)).rejects.toMatchObject({ status: 503 });
    await expect(renamePlan(owner, id, 1, 'New')).rejects.toMatchObject({
      status: 503,
    });
    await expect(deletePlan(owner, id, 1)).rejects.toMatchObject({
      status: 503,
    });
    await expect(createPlan(owner, 'New', plan)).rejects.toMatchObject({
      status: 503,
    });
    await expect(updatePlan(owner, id, 1, plan)).rejects.toMatchObject({
      status: 503,
    });
  },
);

it('does not confirm a write when the revision trigger is missing', async () => {
  database.mockResolvedValueOnce(Response.json([row]));
  await expect(updatePlan(owner, id, 1, plan)).rejects.toMatchObject({
    status: 503,
  });
});

it('reports a revoked database session even when the signed claims are still valid', async () => {
  database.mockResolvedValueOnce(
    Response.json({ message: 'Session expired' }, { status: 401 }),
  );
  await expect(listPlans(owner)).rejects.toMatchObject({ status: 401 });
});

it('refuses to create under another session after a cookie change', async () => {
  await expect(createPlan(other, 'Private', plan)).rejects.toMatchObject({
    status: 403,
  });
  expect(database).not.toHaveBeenCalled();
});

it.each([
  [{ origin: 'https://other.example.org' }, 403],
  [{ origin: 'null' }, 403],
  [{ origin: '' }, 403],
  [{ 'sec-fetch-site': 'cross-site' }, 403],
  [{ 'x-expected-user': '' }, 403],
  [{ 'content-type': 'text/plain' }, 415],
  [{ 'content-length': '40000' }, 413],
] as const)('refuses invalid request headers %j', async (headers, status) => {
  const response = await send(
    JSON.stringify({ action: 'delete', id, revision: 1 }),
    headers,
  );
  expect(response.status).toBe(status);
  expect(response.headers.get('cache-control')).toBe('private, no-store');
  expect(database).not.toHaveBeenCalled();
});

it('checks the original host even when Next normalizes the loopback URL', async () => {
  database.mockResolvedValueOnce(Response.json([]));
  const request = (origin: string) =>
    new Request('http://localhost:3000/api/user/plans', {
      method: 'POST',
      headers: {
        origin,
        host: '127.0.0.1:3000',
        'x-expected-user': owner,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ action: 'list' }),
    });
  expect((await POST(request('http://localhost:3000'))).status).toBe(403);
  expect((await POST(request('http://127.0.0.1:3000'))).status).toBe(200);
});

it('does not claim a save on denied or empty inserts', async () => {
  database
    .mockResolvedValueOnce(Response.json({ code: '42501' }, { status: 403 }))
    .mockResolvedValueOnce(Response.json(null));
  await expect(createPlan(owner, 'New', plan)).rejects.toMatchObject({
    status: 403,
  });
  await expect(createPlan(owner, 'New', plan)).rejects.toMatchObject({
    status: 500,
  });
});

it('limits UTF-8 bytes even without content-length', async () => {
  const response = await send(
    JSON.stringify({ action: 'create', plan, name: '界'.repeat(12000) }),
  );
  expect(response.status).toBe(413);
  expect(database).not.toHaveBeenCalled();
});

it.each([
  '{',
  'null',
  '[]',
  '{}',
  JSON.stringify({ action: 'create', name: ' ', plan }),
  JSON.stringify({ action: 'create', name: 'Two', plan, owner_id: other }),
  JSON.stringify({
    action: 'create',
    name: 'Two',
    plan: { ...plan, study: { start: '203108', pace: 1, breaks: ['203205'] } },
  }),
  JSON.stringify({
    action: 'update',
    id,
    revision: 1,
    plan: { ...plan, study: { start: '203108', pace: 1, breaks: [] } },
  }),
  JSON.stringify({
    action: 'create',
    name: 'Two',
    plan: { ...plan, userId: other },
  }),
  JSON.stringify({
    action: 'update',
    id,
    revision: 1,
    plan: { ...plan, items: [...plan.items, ...plan.items] },
  }),
  JSON.stringify({ action: 'open', id: 'not-a-uuid' }),
  JSON.stringify({ action: 'rename', id, name: 'a'.repeat(81), revision: 1 }),
  JSON.stringify({ action: 'rename', id, name: 'a\u0000b', revision: 1 }),
  JSON.stringify({ action: 'delete', id, revision: 0 }),
  JSON.stringify({ action: 'delete', id, revision: 1.2 }),
  JSON.stringify({ action: 'delete', id }),
])('rejects malformed input %s', async (body) => {
  expect((await send(body)).status).toBe(400);
  expect(database).not.toHaveBeenCalled();
});

it('keeps provider details out of errors and logs', async () => {
  const log = jest.spyOn(console, 'error').mockImplementation(() => {});
  database.mockResolvedValue(
    Response.json({ message: summary.name }, { status: 500 }),
  );
  await expect(createPlan(owner, summary.name, plan)).rejects.toBeInstanceOf(
    PlanError,
  );
  const response = await send(JSON.stringify({ action: 'list' }));
  expect(response.status).toBe(500);
  expect(await response.text()).not.toContain(summary.name);
  expect(log).not.toHaveBeenCalled();
});
