const nextConfig = require('./next.config');

it('keeps planner URLs out of referrers and limits document scripts to this site', async () => {
  const rules = await nextConfig.headers();
  const planner = rules.find((rule) => rule.source === '/planner/:path*');
  const headers = Object.fromEntries(
    planner.headers.map(({ key, value }) => [key, value]),
  );
  expect(headers['Referrer-Policy']).toBe('no-referrer');
  expect(headers['Content-Security-Policy']).toMatch(
    /^script-src 'self' 'unsafe-inline';/,
  );
});

describe('next.config redirects', () => {
  it('permanently redirects availability to schedule without a redirect chain', async () => {
    const redirects = await nextConfig.redirects();
    const availabilityRedirects = redirects.filter(
      (redirect) => redirect.source === '/availability',
    );

    expect(availabilityRedirects).toEqual([
      {
        source: '/availability',
        destination: '/schedule',
        permanent: true,
      },
    ]);
    expect(redirects.some((redirect) => redirect.source === '/schedule')).toBe(
      false,
    );
  });
});
