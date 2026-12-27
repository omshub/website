import type { Metadata } from 'next';

export function studentResourceMetadata(
  path: '/documents' | '/costs' | '/planner',
  title: string,
  description: string,
): Metadata {
  const canonical = `https://www.omshub.org${path}`;
  return {
    title,
    description,
    alternates: { canonical },
    openGraph: { title, description, url: canonical, siteName: 'OMSHub' },
    twitter: { card: 'summary_large_image', title, description },
  };
}
