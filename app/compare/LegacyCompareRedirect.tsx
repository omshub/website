'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Container, Text } from '@mantine/core';
import BrowserCourseData from '../_components/BrowserCourseData';
import { getCourseCatalog } from '@/lib/courseData';
import {
  buildCourseComparePath,
  parseCompareCatalog,
  parseCompareSelection,
} from '@/lib/compareSelection';

interface LegacyCompareRedirectProps {
  courses: string | string[] | null;
}

function RedirectWhenReady({
  courses,
  catalog,
}: {
  courses: string | string[] | null;
  catalog: unknown;
}) {
  const router = useRouter();
  const parsedCatalog = parseCompareCatalog(catalog) ?? {};
  const selection = parseCompareSelection(courses, parsedCatalog);
  const target =
    selection.ids.length > 0
      ? buildCourseComparePath(selection.ids[0], selection.ids)
      : '/course';
  const replacedRef = useRef<string | null>(null);

  useEffect(() => {
    if (replacedRef.current === target) return;
    replacedRef.current = target;
    router.replace(target);
  }, [router, target]);

  return (
    <Container py='xl' ta='center'>
      <Text role='status'>Opening comparison…</Text>
    </Container>
  );
}

export default function LegacyCompareRedirect({
  courses,
}: LegacyCompareRedirectProps) {
  return (
    <BrowserCourseData load={getCourseCatalog} loading='Loading comparison…'>
      {(catalog) => <RedirectWhenReady courses={courses} catalog={catalog} />}
    </BrowserCourseData>
  );
}
