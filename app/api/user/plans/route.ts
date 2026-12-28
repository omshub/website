import { uncachedApiJson } from '@/lib/cacheHeaders';
import { privatePlansEnabled } from '@/lib/privatePlans';
import { getAuthenticatedClaims } from '@/lib/supabase/auth';
import type { Json, Tables } from '@/lib/supabase/database.types';
import { createClient } from '@/lib/supabase/server';
import type { Plan } from '../../../planner/_lib';
import { parsePlan } from '../../../planner/_lib/plan';
import type { PlanSummary, SavedPlan } from '../../../planner/profile';
import { readPlanRequest } from './request';

const summaryColumns = 'id,name,revision,updated_at';
const planColumns = `${summaryColumns},plan`;
type Row = Tables<'planner_plans'>;

function summary(row: Omit<Row, 'owner_id' | 'plan'>): PlanSummary {
  return {
    id: row.id,
    name: row.name,
    revision: row.revision,
    updatedAt: row.updated_at,
  };
}

function failure(status: number) {
  return uncachedApiJson({ error: 'Could not access saved plans' }, { status });
}

function databaseFailure(error: { code: string }, status: number) {
  if (status === 401 || status === 403) return failure(status);
  if (status === 404 || error.code === 'PGRST204' || error.code === '42703')
    return failure(503);
  return failure(error.code === '42501' ? 403 : 500);
}

function saved(row: Omit<Row, 'owner_id'>) {
  const plan = parsePlan(row.plan);
  if (!plan) return failure(500);
  return uncachedApiJson<SavedPlan>({ ...summary(row), plan });
}

function planJson(plan: Plan): Json {
  return {
    ...plan,
    items: plan.items.map((item) => ({ ...item })),
    shortlist: plan.shortlist?.slice(),
  };
}

export async function POST(request: Request) {
  if (!privatePlansEnabled()) return failure(503);
  const origin = request.headers.get('origin');
  const site = request.headers.get('sec-fetch-site');
  // Next normalizes loopback addresses to localhost in request.url.
  const url = new URL(request.url);
  const host = request.headers.get('host') ?? url.host;
  if (
    origin !== `${url.protocol}//${host}` ||
    (site && site !== 'same-origin')
  ) {
    return failure(403);
  }
  if (
    request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !==
    'application/json'
  ) {
    return failure(415);
  }

  try {
    const db = await createClient();
    const auth = await getAuthenticatedClaims(db, { requirePermanent: true });
    if (!auth) return failure(401);
    if (request.headers.get('x-expected-user') !== auth.userId)
      return failure(403);

    const input = await readPlanRequest(request);
    if (input === 'oversize') return failure(413);
    if (!input) return failure(400);

    const plans = db.from('planner_plans');
    if (input.action === 'list') {
      const { data, error, status } = await plans
        .select(summaryColumns)
        .eq('owner_id', auth.userId)
        .order('updated_at', { ascending: false })
        .order('id');
      if (error) return databaseFailure(error, status);
      return uncachedApiJson(data.map(summary));
    }
    if (input.action === 'create') {
      const { data, error, status } = await plans
        .insert({ name: input.name, plan: planJson(input.plan) })
        .select(planColumns)
        .single();
      if (error) return databaseFailure(error, status);
      if (!data) return failure(500);
      return saved(data);
    }
    if (input.action === 'open') {
      const { data, error, status } = await plans
        .select(planColumns)
        .eq('owner_id', auth.userId)
        .eq('id', input.id)
        .maybeSingle();
      if (error) return databaseFailure(error, status);
      return data ? saved(data) : failure(404);
    }

    const match = {
      owner_id: auth.userId,
      id: input.id,
      revision: input.revision,
    };
    if (input.action === 'delete') {
      const { data, error, status } = await plans
        .delete()
        .match(match)
        .select('id');
      if (error) return databaseFailure(error, status);
      if (data.length) return uncachedApiJson(null);
    } else {
      const changes =
        input.action === 'rename'
          ? { name: input.name }
          : { plan: planJson(input.plan) };
      const { data, error, status } = await plans
        .update(changes)
        .match(match)
        .select(planColumns);
      if (error) return databaseFailure(error, status);
      if (data.length) {
        if (data[0].revision !== input.revision + 1) return failure(503);
        return saved(data[0]);
      }
    }

    // Only a record still visible to this account can be in conflict.
    const current = await db
      .from('planner_plans')
      .select('revision')
      .eq('owner_id', auth.userId)
      .eq('id', input.id)
      .maybeSingle();
    if (current.error) return databaseFailure(current.error, current.status);
    if (!current.data) return failure(404);
    return failure(current.data.revision === input.revision ? 403 : 409);
  } catch {
    return failure(500);
  }
}
