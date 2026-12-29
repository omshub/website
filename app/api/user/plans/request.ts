import { parsePlan } from '../../../planner/_lib/plan';
import type { PlanRequest } from '../../../planner/profile';

const maxBytes = 32 * 1024;
const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
const invalidName = new RegExp('[\\p{Cc}\\p{Cs}]', 'u');

function parse(input: unknown): PlanRequest | null {
  if (!input || typeof input !== 'object' || !('action' in input)) return null;
  const { action } = input;
  const size = Object.keys(input).length;
  if (action === 'list' && size === 1) return { action };

  const name =
    'name' in input && typeof input.name === 'string' ? input.name.trim() : '';
  if (name.length > 80 || invalidName.test(name)) return null;
  if (action === 'create' && name && 'plan' in input && size === 3) {
    const plan = parsePlan(input.plan);
    return plan && { action, name, plan };
  }

  if (!('id' in input) || typeof input.id !== 'string' || !uuid.test(input.id))
    return null;
  const { id } = input;
  if (action === 'open' && size === 2) return { action, id };
  if (!('revision' in input)) return null;
  const { revision } = input;
  if (
    typeof revision !== 'number' ||
    !Number.isInteger(revision) ||
    revision < 1 ||
    revision > 2147483647
  )
    return null;
  if (action === 'delete' && size === 3) return { action, id, revision };
  if (action === 'rename' && name && size === 4) {
    return { action, id, revision, name };
  }
  if (action === 'update' && 'plan' in input && size === 4) {
    const plan = parsePlan(input.plan);
    return plan && { action, id, revision, plan };
  }
  return null;
}

export async function readPlanRequest(request: Request) {
  if (!request.body) return null;
  if (Number(request.headers.get('content-length')) > maxBytes)
    return 'oversize';
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let size = 0;
  let body = '';
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        return 'oversize';
      }
      body += decoder.decode(value, { stream: true });
    }
    return parse(JSON.parse(body + decoder.decode()));
  } catch {
    return null;
  }
}
