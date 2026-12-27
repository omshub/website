const nextConfig = require('./next.config');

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
