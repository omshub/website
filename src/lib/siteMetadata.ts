import type { Metadata } from 'next';

export const SITE_URL = 'https://www.omshub.org';
export const SITE_NAME = 'OMSHub';
export const DEFAULT_SITE_TITLE = 'OMSHub - Georgia Tech OMS Course Reviews';
export const TITLE_TEMPLATE = `%s | ${SITE_NAME}`;

export const DEFAULT_OG_IMAGE = {
  url: `${SITE_URL}/opengraph-image`,
  width: 1200,
  height: 630,
  alt: DEFAULT_SITE_TITLE,
};

export function siteUrl(path = '/'): string {
  if (!path || path === '/') return SITE_URL;
  return `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

export function pageTitle(title: string): string {
  return `${title} | ${SITE_NAME}`;
}

export function coursePath(courseId: string): string {
  return `/course/${courseId}`;
}

export function courseUrl(courseId: string): string {
  return siteUrl(coursePath(courseId));
}

export const INDEXABLE_ROBOTS: NonNullable<Metadata['robots']> = {
  index: true,
  follow: true,
  googleBot: {
    index: true,
    follow: true,
    'max-video-preview': -1,
    'max-image-preview': 'large',
    'max-snippet': -1,
  },
};

interface PageMetadataOptions {
  title: string;
  description: string;
  path: string;
}

export function buildPageMetadata({
  title,
  description,
  path,
}: PageMetadataOptions): Metadata {
  const url = siteUrl(path);
  const fullTitle = pageTitle(title);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: 'website',
      locale: 'en_US',
      url,
      siteName: SITE_NAME,
      title: fullTitle,
      description,
      images: [DEFAULT_OG_IMAGE],
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description,
      images: [DEFAULT_OG_IMAGE.url],
    },
    robots: INDEXABLE_ROBOTS,
  };
}
