import type { Plan } from './_lib';

export type PlanSummary = {
  id: string;
  name: string;
  revision: number;
  updatedAt: string;
};
export type SavedPlan = PlanSummary & { plan: Plan };

export type PlanRequest =
  | { action: 'list' }
  | { action: 'open'; id: string }
  | { action: 'create'; name: string; plan: Plan }
  | { action: 'update'; id: string; revision: number; plan: Plan }
  | { action: 'rename'; id: string; revision: number; name: string }
  | { action: 'delete'; id: string; revision: number };

export class PlanError extends Error {
  readonly status: number;

  constructor(status: number) {
    super('Could not access saved plans');
    this.status = status;
  }
}

// Use a fixed URL even for reads. Neither names nor record IDs belong in logs.
async function request<T>(ownerId: string, body: PlanRequest): Promise<T> {
  const response = await fetch('/api/user/plans', {
    method: 'POST',
    mode: 'same-origin',
    redirect: 'error',
    referrerPolicy: 'strict-origin',
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      'X-Expected-User': ownerId,
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new PlanError(response.status);
  return response.json();
}

export function listPlans(ownerId: string) {
  return request<PlanSummary[]>(ownerId, { action: 'list' });
}

export function openPlan(ownerId: string, id: string) {
  return request<SavedPlan>(ownerId, { action: 'open', id });
}

export function createPlan(ownerId: string, name: string, plan: Plan) {
  return request<SavedPlan>(ownerId, { action: 'create', name, plan });
}

export function updatePlan(
  ownerId: string,
  id: string,
  revision: number,
  plan: Plan,
) {
  return request<SavedPlan>(ownerId, { action: 'update', id, revision, plan });
}

export function renamePlan(
  ownerId: string,
  id: string,
  revision: number,
  name: string,
) {
  return request<SavedPlan>(ownerId, { action: 'rename', id, revision, name });
}

export async function deletePlan(ownerId: string, id: string, revision: number) {
  await request<null>(ownerId, { action: 'delete', id, revision });
}
