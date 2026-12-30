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

function isActiveLegacyCompareRoute(courses: string | string[] | null) {
  if (typeof window === 'undefined') return false;
  const pathname = window.location.pathname;
  if (pathname !== '/compare' && pathname !== '/compare/') return false;
  const current = new URLSearchParams(window.location.search).getAll('courses');
  if (courses === null) return current.length === 0;
  if (Array.isArray(courses)) {
    return (
      current.length === courses.length &&
      courses.every((value, index) => current[index] === value)
    );
  }
  return current.length === 1 && current[0] === courses;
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
  const replacedTargetRef = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    const redirectWhenActive = () => {
      if (!active) return;
      if (!isActiveLegacyCompareRoute(courses)) return;
      if (replacedTargetRef.current === target) return;
      replacedTargetRef.current = target;
      router.replace(target);
    };

    redirectWhenActive();
    window.addEventListener('popstate', redirectWhenActive);
    return () => {
      active = false;
      window.removeEventListener('popstate', redirectWhenActive);
    };
  }, [courses, router, target]);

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
