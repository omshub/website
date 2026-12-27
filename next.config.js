/** @type {import('next').NextConfig} */

module.exports = {
  reactStrictMode: true,

  async redirects() {
    return [
      ...[
        '/gt_quad%202.jpg',
        '/gt_quad_original.jpg',
        '/gt_quad_optimized.jpg',
      ].map((source) => ({
        source,
        destination: '/gt_quad.jpg',
        permanent: true,
      })),
      {
        source: '/availability',
        destination: '/schedule',
        permanent: true,
      },
    ];
  },

  // Allow Clarity bot to access assets for session replay
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'Access-Control-Allow-Origin',
            value: '*',
          },
        ],
      },
      {
        source: '/planner/:path*',
        headers: [
          { key: 'Referrer-Policy', value: 'no-referrer' },
          {
            key: 'Content-Security-Policy',
            value: `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : ''}; object-src 'none'; base-uri 'self'; frame-ancestors 'none'`,
          },
        ],
      },
      {
        source: '/_next/static/:path*',
        headers: [
          {
            key: 'Access-Control-Allow-Origin',
            value: '*',
          },
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
    ];
  },
  // Disable source maps in production for better performance
  productionBrowserSourceMaps: false,

  env: {
    browserCourseData: String(
      process.env.VERCEL_ENV === 'preview' ||
        process.env.VERCEL_ENV === 'development' ||
        (!process.env.VERCEL &&
          !process.env.VERCEL_ENV &&
          !(process.env.NODE_ENV === 'development' && process.env.OMSHUB_LOCAL_DATA === '1')),
    ),
    baseUrl: process.env.BASE_URL,
    apiKey: process.env.API_KEY,
    authDomain: process.env.AUTH_DOMAIN,
    projectId: process.env.PROJECT_ID,
    storageBucket: process.env.STORAGE_BUCKET,
    messagingSenderId: process.env.MESSAGING_SENDER_ID,
    appId: process.env.APP_ID,
    measurementId: process.env.MEASUREMENT_ID,
  },

  compiler: {
    // Strip console.log/warn/info/debug in prod for performance and to avoid
    // leaking internal state, but KEEP console.error so real errors reach
    // Vercel's runtime logs. Set DEBUG_AUTH=1 to preserve all console.* for
    // local `pnpm build && pnpm start` repro of auth flows.
    removeConsole:
      process.env.NODE_ENV === 'production' && process.env.DEBUG_AUTH !== '1'
        ? { exclude: ['error'] }
        : false,
  },

  // Image optimization settings
  images: {
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048],
    imageSizes: [16, 32, 48, 64, 96, 128, 256],
    minimumCacheTTL: 31536000, // 1 year cache
  },

  // Experimental features for performance
  experimental: {
    optimizePackageImports: [
      '@mantine/core',
      '@mantine/hooks',
      '@mantine/spotlight',
      '@mantine/notifications',
      '@tabler/icons-react',
      '@supabase/supabase-js',
    ],
    // Keep CSS in immutable shared chunks so navigating between course pages
    // does not resend the full stylesheet with every HTML response.
    inlineCss: false,
  },

  // Reduce unused JavaScript with tree shaking
  modularizeImports: {
    '@tabler/icons-react': {
      transform: '@tabler/icons-react/dist/esm/icons/{{member}}',
    },
  },
};
