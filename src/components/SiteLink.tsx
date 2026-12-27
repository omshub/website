'use client';

import type { ComponentProps } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { isPlannerPath } from '@/lib/plannerPath';

export default function SiteLink({
  href,
  ...props
}: ComponentProps<'a'> & { href: string }) {
  const pathname = usePathname();
  if (isPlannerPath(pathname) || isPlannerPath(href)) {
    return <a {...props} href={href} rel='noreferrer' />;
  }
  return <Link {...props} href={href} prefetch={false} />;
}
