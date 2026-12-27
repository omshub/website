import React from 'react';
import { Metadata, Viewport } from 'next';
import DocumentBoundary from '@/components/analytics/DocumentBoundary';
import { ColorSchemeScript } from '@mantine/core';
import { OrganizationSchema, WebsiteSchema } from '@/components/StructuredData';
import Providers from '@/components/providers/Providers';
import {
  DEFAULT_SITE_TITLE,
  INDEXABLE_ROBOTS,
  SITE_URL,
  TITLE_TEMPLATE,
} from '@/lib/siteMetadata';
import { inter } from './fonts';

import '@mantine/core/styles.css';
import '@mantine/notifications/styles.css';
import '@mantine/spotlight/styles.css';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: DEFAULT_SITE_TITLE,
    template: TITLE_TEMPLATE,
  },
  description:
    'Community-driven course reviews for Georgia Tech Online Master\'s programs. Read honest student reviews, ratings, and workload estimates for OMSCS, OMSA, and OMSCyber courses.',
  keywords: [
    'Georgia Tech',
    'OMSCS',
    'OMSA',
    'OMSCyber',
    'online masters',
    'course reviews',
    'computer science',
    'analytics',
    'cybersecurity',
    'GT OMS',
    'student reviews',
    'course ratings',
    'workload',
    'difficulty',
  ],
  authors: [{ name: 'OMSHub Community' }],
  creator: 'OMSHub',
  publisher: 'OMSHub',
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  robots: INDEXABLE_ROBOTS,
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION,
  },
};

export const viewport: Viewport = {
  initialScale: 1,
  width: 'device-width',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#1a1b1e' },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <head>
        <link rel="shortcut icon" href="/favicon.ico" />
        <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
        <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
        <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" />
        <link rel="manifest" href="/site.webmanifest" />
        <ColorSchemeScript defaultColorScheme="auto" />
        {/* WCAG-compliant dimmed color override */}
        <style dangerouslySetInnerHTML={{ __html: `
          :root, [data-mantine-color-scheme="light"] { --mantine-color-dimmed: #636c76 !important; }
          [data-mantine-color-scheme="dark"] { --mantine-color-dimmed: #a6a7ab !important; }
        `}} />

        {/* Schema.org Structured Data for SEO */}
        <OrganizationSchema />
        <WebsiteSchema />
      </head>
      <body suppressHydrationWarning>
        <DocumentBoundary vercel={Boolean(process.env.VERCEL)}>
          <Providers>{children}</Providers>
        </DocumentBoundary>
      </body>
    </html>
  );
}
