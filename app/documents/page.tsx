import type { Metadata } from 'next';
import { unstable_rethrow } from 'next/navigation';
import { loadStudentGuides, type StudentGuides } from '@/lib/studentResources';
import { getTermLabel } from '../schedule/_lib/semesters';
import styles from './documents.module.css';

export const metadata: Metadata = {
  title: 'Documents and student guides',
  description:
    'Search OMSHub guides for Georgia Tech online master’s students by topic, program or term.',
  alternates: { canonical: 'https://www.omshub.org/documents' },
};

type Guide = StudentGuides['guides'][number];
type Filters = { q?: string | string[]; topic?: string | string[] };

const programNames = { cs: 'OMSCS', a: 'OMSA', cy: 'OMSCyber' };
const destinations = [
  { href: '/costs', label: 'Tuition and costs' },
  { href: '/schedule', label: 'Course schedule' },
  { href: '/course', label: 'Course catalog' },
  { href: '/recents', label: 'Recent reviews' },
] as const;
const searchLimit = 100;

function matches(guide: Guide, words: string[]) {
  if (!words.length) return true;
  const text = [
    guide.title,
    guide.topic,
    guide.summary,
    ...guide.programs.map((program) => programNames[program]),
    guide.term && getTermLabel(guide.term),
    ...guide.sources,
    ...guide.sections.flatMap(({ heading, paragraphs }) => [
      heading,
      ...paragraphs,
    ]),
  ]
    .join(' ')
    .toLowerCase();
  return words.every((word) => text.includes(word));
}

function GuideArticle({ guide }: { guide: Guide }) {
  const links = destinations.filter(({ href }) => guide.related.includes(href));
  return (
    <article
      id={`guide-${guide.slug}`}
      aria-labelledby={`title-${guide.slug}`}
      tabIndex={-1}
    >
      <div className={styles.scope}>
        {guide.topic} ·{' '}
        {guide.programs.map((program) => programNames[program]).join(', ')}
        {guide.term && ` · ${getTermLabel(guide.term)}`}
      </div>
      <h2 id={`title-${guide.slug}`}>{guide.title}</h2>
      <p className={styles.summary}>{guide.summary}</p>
      {guide.sections.map(({ heading, paragraphs }, index) => (
        <section key={index}>
          <h3>{heading}</h3>
          {paragraphs.map((paragraph, line) => (
            <p key={line}>{paragraph}</p>
          ))}
        </section>
      ))}
      <div className={styles.evidence}>
        Checked <time dateTime={guide.verifiedOn}>{guide.verifiedOn}</time>
        <div>Sources: {guide.sources.join('; ')}</div>
      </div>
      <div className={styles.actions}>
        {links.map(({ href, label }) => (
          <a key={href} href={href}>
            {label}
          </a>
        ))}
        <a href='#documents-index'>Back to index</a>
      </div>
    </article>
  );
}

export default async function DocumentsPage({
  searchParams,
}: {
  searchParams: Promise<Filters>;
}) {
  const { q, topic } = await searchParams;
  let library: StudentGuides;
  try {
    library = await loadStudentGuides();
  } catch (error) {
    unstable_rethrow(error);
    return (
      <div className={styles.library}>
        <h1>Documents</h1>
        <p role='alert'>Student guides are temporarily unavailable.</p>
        <a href='/documents'>Try again</a>
      </div>
    );
  }

  const topics = Array.from(
    new Set(library.guides.map((guide) => guide.topic)),
  );
  const selected =
    typeof topic === 'string' && topics.includes(topic) ? topic : '';
  const query = typeof q === 'string' ? q.slice(0, searchLimit).trim() : '';
  const words = query.toLowerCase().match(/\S+/g) ?? [];
  const guides = library.guides.filter(
    (guide) => (!selected || guide.topic === selected) && matches(guide, words),
  );

  return (
    <div className={styles.library}>
      <h1>Documents</h1>
      <p className={styles.intro}>
        Student guides for OMSCS, OMSA and OMSCyber. For rates and payment
        deadlines, see <a href='/costs'>Tuition and costs</a>.
      </p>
      <form
        action='/documents'
        method='get'
        role='search'
        aria-label='Student guides'
      >
        <label>
          Search guides
          <input
            type='search'
            name='q'
            defaultValue={query}
            maxLength={searchLimit}
            placeholder='Keyword, program or term'
          />
        </label>
        <label>
          Topic
          <select name='topic' defaultValue={selected}>
            <option value=''>All topics</option>
            {topics.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        <button type='submit'>Search</button>
        {(query || selected) && <a href='/documents'>Clear filters</a>}
      </form>
      {guides.length === 0 ? (
        <p role='status'>
          No guides match. Try fewer words or choose another topic.
        </p>
      ) : (
        <div className={styles.reading}>
          <nav id='documents-index' aria-label='Guide index' tabIndex={-1}>
            <h2>
              {guides.length} {guides.length === 1 ? 'guide' : 'guides'}
            </h2>
            <ul>
              {guides.map(({ slug, title }) => (
                <li key={slug}>
                  <a href={`#guide-${slug}`}>{title}</a>
                </li>
              ))}
            </ul>
          </nav>
          <div>
            {guides.map((guide) => (
              <GuideArticle key={guide.slug} guide={guide} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
