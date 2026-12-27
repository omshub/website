import {
  IconBook,
  IconCalendar,
  IconChevronDown,
  IconCurrencyDollar,
  IconSearch,
} from '@tabler/icons-react';
import { unstable_rethrow } from 'next/navigation';
import { studentResourceMetadata } from '@/lib/studentResourceMetadata';
import { loadStudentGuides, type StudentGuides } from '@/lib/studentResources';
import { getTermLabel } from '../schedule/_lib/semesters';
import styles from './documents.module.css';

export const metadata = studentResourceMetadata(
  '/documents',
  'Documents and student guides',
  'Search OMSHub guides for Georgia Tech online master’s students by topic, program or term.',
);

type Guide = StudentGuides['guides'][number];
type Filters = { q?: string | string[]; topic?: string | string[] };

const programNames = { cs: 'OMSCS', a: 'OMSA', cy: 'OMSCyber' };
const destinations = [
  { href: '/schedule', label: 'Course schedule' },
  { href: '/course', label: 'Course catalog' },
  { href: '/recents', label: 'Recent reviews' },
] as const;
const searchLimit = 100;
const reviewed = new Intl.DateTimeFormat('en-US', {
  dateStyle: 'long',
  timeZone: 'UTC',
});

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

function GuideArticle({ guide, page }: { guide: Guide; page: number }) {
  const links = destinations.filter(({ href }) => guide.related.includes(href));
  return (
    <article
      data-page={page}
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
      <p className={styles.byline}>
        By OMSHub · Reviewed{' '}
        <time dateTime={guide.verifiedOn}>
          {reviewed.format(new Date(guide.verifiedOn))}
        </time>
      </p>
      <p className={styles.summary}>{guide.summary}</p>
      {guide.sections.length > 1 && (
        <nav aria-label='In this guide' className={styles.outline}>
          <strong>In this guide</strong>
          {guide.sections.map(({ heading }, index) => (
            <a key={index} href={`#section-${index}-${guide.slug}`}>
              {heading}
            </a>
          ))}
        </nav>
      )}
      {guide.sections.map(({ heading, paragraphs }, index) => (
        <section key={index}>
          <h3 id={`section-${index}-${guide.slug}`} tabIndex={-1}>
            {heading}
          </h3>
          {paragraphs.map((paragraph, line) => (
            <p key={line}>{paragraph}</p>
          ))}
        </section>
      ))}
      <div className={styles.evidence}>
        <strong>Sources</strong>
        <ul>
          {guide.sources.map((source, index) => (
            <li key={index}>{source}</li>
          ))}
        </ul>
      </div>
      <div className={styles.actions}>
        <a href='#documents-index'>Back to index</a>
        <a href={`#guide-${guide.slug}`}>Top of guide</a>
        {guide.related.includes('/costs') && (
          <a href='/costs'>Check rates and payment deadlines</a>
        )}
        {links.map(({ href, label }) => (
          <a key={href} href={href}>
            {label}
          </a>
        ))}
      </div>
    </article>
  );
}

function Handbook({ guides }: { guides: StudentGuides['guides'] }) {
  const count = `${guides.length} ${guides.length === 1 ? 'guide' : 'guides'}`;
  // Fragments never reach the server. Pair each index row with its article by position only.
  const selection = guides
    .map((_, index) => {
      const article = `[data-page="${index}"]`;
      return `.${styles.reading}:has(${article}:target, ${article} :target) [data-entry="${index}"]`;
    })
    .join(', ');
  return (
    <div className={styles.reading}>
      <style>{`${selection} { --current: inline; --marker: #b3a369; --fill: var(--wash); }`}</style>
      <nav
        id='documents-index'
        aria-label='Guide index'
        tabIndex={-1}
        className={styles.index}
      >
        <h2>{count}</h2>
        <a className={styles.browse} href='#documents-index'>
          Browse {count} <IconChevronDown size={18} aria-hidden />
        </a>
        <ul>
          {guides.map(({ slug, title, summary }, index) => (
            <li key={slug}>
              <a
                data-entry={index}
                href={`#guide-${slug}`}
                className={styles.entry}
                aria-label={title}
                aria-describedby={`preview-${slug}`}
              >
                <strong>{title}</strong>
                <span id={`preview-${slug}`} className={styles.preview}>
                  <span className={styles.current}>Reading: </span>
                  {summary}
                </span>
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div className={styles.pages}>
        {guides.map((guide, index) => (
          <GuideArticle key={guide.slug} guide={guide} page={index} />
        ))}
      </div>
    </div>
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
      <div className={styles.heading}>
        <h1>
          <IconBook aria-hidden size={30} />
          Documents
        </h1>
        <div className={styles.tools}>
          <a href='/planner'>
            <IconCalendar aria-hidden size={18} />
            Degree planner
          </a>
          <a href='/costs'>
            <IconCurrencyDollar aria-hidden size={18} />
            Tuition and costs
          </a>
        </div>
      </div>
      <form
        action='/documents'
        method='get'
        role='search'
        aria-label='Student guides'
      >
        <label className={styles.search}>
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
          <IconChevronDown aria-hidden size={18} />
        </label>
        <button type='submit'>
          <IconSearch aria-hidden size={18} />
          Search
        </button>
        {(query || selected) && <a href='/documents'>Clear filters</a>}
      </form>
      {guides.length === 0 ? (
        <p role='status'>
          No guides match. Try fewer words or choose another topic.
        </p>
      ) : (
        <Handbook guides={guides} />
      )}
    </div>
  );
}
