import { Metadata } from 'next';
import { buildPageMetadata } from '@/lib/siteMetadata';

export const metadata: Metadata = buildPageMetadata({
  title: 'About',
  description:
    'Learn about OMSHub, a community-driven platform for Georgia Tech OMS course reviews that is open source, privacy-first, and non-profit.',
  path: '/about',
});

export default function AboutLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
