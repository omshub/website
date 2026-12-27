import { readCourseData } from '@/lib/courseDataSource';

function failure(status: number) {
  return new Response(null, {
    status,
    headers: { 'Cache-Control': 'private, no-store' },
  });
}

export async function GET(request: Request) {
  const { pathname, search } = new URL(request.url);
  const prefix = '/api/course-data/';
  if (search || !pathname.startsWith(prefix)) return failure(404);

  const result = await readCourseData(pathname.slice(prefix.length));
  if (result.status !== 200) return failure(result.status);

  return new Response(
    request.method === 'HEAD' ? null : JSON.stringify(result.data),
    {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': `public, max-age=${result.ttl === 60 ? 0 : 60}`,
        'Vercel-CDN-Cache-Control': `public, s-maxage=${result.ttl}, stale-while-revalidate=${result.ttl}`,
      },
    },
  );
}

export { GET as HEAD };
