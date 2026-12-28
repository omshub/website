import type { NextRequest } from 'next/server';
import { publicApiJson, uncachedApiJson } from '@/lib/cacheHeaders';
import { COMPARE_QUERY_PARAM } from '@/lib/compareSelection';
import { loadStrictCompare } from '@/lib/compareDataServer';

const INVALID_SELECTION =
  'A valid courses parameter with 1 to 3 public course IDs is required';

export async function GET(request: NextRequest) {
  const params = new URL(request.url).searchParams;
  const keys = Array.from(new Set(params.keys()));
  if (keys.some((key) => key !== COMPARE_QUERY_PARAM)) {
    return uncachedApiJson(
      { error: 'Unsupported query parameters' },
      { status: 400 },
    );
  }

  const selections = params.getAll(COMPARE_QUERY_PARAM);
  if (selections.length !== 1 || selections[0] === '') {
    return uncachedApiJson({ error: INVALID_SELECTION }, { status: 400 });
  }

  const result = await loadStrictCompare(selections[0]);
  if (!result.ok) {
    return uncachedApiJson({ error: result.error }, { status: result.status });
  }
  return publicApiJson(result.payload);
}
