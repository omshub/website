import { unstable_rethrow } from 'next/navigation';
import { studentResourceMetadata } from '@/lib/studentResourceMetadata';
import { loadStudentGuides } from '@/lib/studentResources';
import { studentTools as tools } from '@/components/studentTools';
import PageLayout from '../_components/PageLayout';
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
  const library =
    process.env.browserCourseData === 'true'
      ? undefined
      : await loadStudentGuides().catch((error: unknown) => {
          unstable_rethrow(error);
          return null;
        });
  return (
    <PageLayout
      badge='Student Resources'
      title='Student Handbook'
      description='Search Georgia Tech OMS guides by topic, program, or semester.'
    >
      <div className={tools.workspace}>
        {library === undefined ? (
          <BrowserDocuments q={q} topic={topic} />
        ) : (
          <DocumentsContent {...{ q, topic, library }} />
        )}
      </div>
    </PageLayout>
  );
}
