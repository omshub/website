import { useEffect, useState, type ReactNode } from 'react';
import { Button, Container, Text } from '@mantine/core';
import { getCourseCatalog, getCourseStats } from '@/lib/courseData';
import { mapDynamicCoursesDataToCourses } from '@/lib/utilities';

export async function loadCourses() {
  const [stats, catalog] = await Promise.all([getCourseStats(), getCourseCatalog()]);
  return mapDynamicCoursesDataToCourses(stats, catalog);
}

export default function BrowserCourseData<T>({ load, children, loading = 'Loading courses…' }: {
  load: () => Promise<T>;
  loading?: string;
  children: (value: T) => ReactNode;
}) {
  const [result, setResult] = useState<{ data: T } | 'loading' | 'error'>('loading');

  useEffect(() => {
    if (result !== 'loading') return;
    let active = true;
    void load().then(
      (data) => { if (active) setResult({ data }); },
      () => { if (active) setResult('error'); },
    );
    return () => { active = false; };
  }, [load, result]);

  if (typeof result === 'object') return children(result.data);
  return (
    <Container py="xl" ta="center">
      {result === 'loading' ? (
        <Text role="status">{loading}</Text>
      ) : (
        <>
          <Text role="alert">Could not load the course catalog.</Text>
          <Button mt="md" onClick={() => setResult('loading')}>Retry</Button>
        </>
      )}
    </Container>
  );
}
