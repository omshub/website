import { unstable_rethrow } from 'next/navigation';
import { studentResourceMetadata } from '@/lib/studentResourceMetadata';
import { loadStudentGuides } from '@/lib/studentResources';
import BrowserDocuments from './BrowserDocuments';
import DocumentsContent, { type Filters } from './DocumentsContent';

export const metadata = studentResourceMetadata(
  '/documents',
  'Documents and student guides',
  'Search OMSHub guides for Georgia Tech online master’s students by topic, program or term.',
);

export default async function DocumentsPage({
  searchParams,
}: {
  searchParams: Promise<Filters>;
}) {
  const { q, topic } = await searchParams;
  if (process.env.browserCourseData === 'true') {
    return <BrowserDocuments q={q} topic={topic} />;
  }
  const library = await loadStudentGuides().catch((error: unknown) => {
    unstable_rethrow(error);
    return null;
  });
  return <DocumentsContent {...{ q, topic, library }} />;
}
