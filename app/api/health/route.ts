import { uncachedApiJson } from '@/lib/cacheHeaders';

// One probe per warm instance, independent of caller-controlled headers or URLs.
let nextProbeAt = 0;

async function databaseReady() {
  const origin = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (
    !origin ||
    !/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(origin) ||
    !key?.startsWith('sb_publishable_')
  ) {
    return false;
  }

  const url = new URL('/rest/v1/reviews?select=id&limit=1', origin);
  try {
    const response = await fetch(url, {
      method: 'HEAD',
      headers: { apikey: key },
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(3000),
    });
    // PostgREST supplies a range even for an empty table. Reject HTML interstitials.
    const range = response.headers.get('content-range');
    return response.status === 200 && (range === '0-0/*' || range === '*/*');
  } catch {
    return false;
  }
}

export async function GET() {
  if (process.env.DATABASE_HEALTH_ENABLED !== 'true') {
    return uncachedApiJson({ status: 'disabled' }, { status: 404 });
  }

  const now = Date.now();
  if (now < nextProbeAt) {
    const response = uncachedApiJson({ status: 'limited' }, { status: 429 });
    response.headers.set(
      'Retry-After',
      String(Math.ceil((nextProbeAt - now) / 1000)),
    );
    return response;
  }
  nextProbeAt = now + 30_000;

  return (await databaseReady())
    ? uncachedApiJson({ status: 'ok' })
    : uncachedApiJson({ status: 'degraded' }, { status: 503 });
}
