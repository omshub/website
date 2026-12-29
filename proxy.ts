import { uncachedApiJson } from '@/lib/cacheHeaders';
import { privatePlansEnabled } from '@/lib/privatePlans';
import { updateSession } from '@/lib/supabase/proxy';
import type { NextRequest } from 'next/server';

export async function proxy(request: NextRequest) {
  if (/^\/api\/user\/plans\/?$/i.test(request.nextUrl.pathname) && !privatePlansEnabled()) {
    return uncachedApiJson({ error: 'Private plans are unavailable' }, { status: 503 });
  }
  return await updateSession(request);
}

export const config = {
  matcher: [
    '/api/user/:path*',
    '/user/:path*',
  ],
};
