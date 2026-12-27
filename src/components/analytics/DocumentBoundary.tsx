'use client';

import { useEffect, useState, type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { isPlannerPath } from '@/lib/plannerPath';
import MicrosoftClarity from './MicrosoftClarity';

const PublicMetrics = dynamic(() => import('./PublicMetrics'), { ssr: false });

export default function DocumentBoundary({
  children,
  vercel,
}: {
  children: ReactNode;
  vercel: boolean;
}) {
  const planner = isPlannerPath(usePathname());
  const [plannerDocument] = useState(planner);
  const crossing = planner !== plannerDocument;

  // An installed recorder outlives its React component. Never mount the other
  // document's contents during a router transition or history restoration.
  useEffect(() => {
    if (crossing) window.location.reload();
  }, [crossing]);

  if (crossing) return null;
  if (planner) return children;

  return (
    <>
      {process.env.NEXT_PUBLIC_CLARITY_ID && (
        <MicrosoftClarity projectId={process.env.NEXT_PUBLIC_CLARITY_ID} />
      )}
      {children}
      {(vercel || process.env.NEXT_PUBLIC_GA_ID) && (
        <PublicMetrics vercel={vercel} />
      )}
    </>
  );
}
