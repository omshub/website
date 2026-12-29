import 'server-only';

export function privatePlansEnabled() {
  const { VERCEL, VERCEL_ENV, VERCEL_TARGET_ENV, NODE_ENV, OMSHUB_LOCAL_DATA } =
    process.env;
  if (
    VERCEL !== undefined ||
    VERCEL_ENV !== undefined ||
    VERCEL_TARGET_ENV !== undefined
  ) {
    return (
      process.env.PRIVATE_PLANS_ENABLED === 'true' &&
      VERCEL === '1' &&
      VERCEL_ENV === 'production' &&
      (VERCEL_TARGET_ENV === undefined || VERCEL_TARGET_ENV === 'production')
    );
  }
  return (
    NODE_ENV === 'development' &&
    OMSHUB_LOCAL_DATA === '1' &&
    /^http:\/\/(127\.0\.0\.1|\[::1\]|localhost):\d+\/?$/.test(
      process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
    )
  );
}
