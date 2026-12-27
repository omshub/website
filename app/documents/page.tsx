import {
  IconCalendar,
  IconChevronDown,
  IconChevronRight,
  IconCurrencyDollar,
  IconListCheck,
  IconSearch,
} from '@tabler/icons-react';
import { unstable_rethrow } from 'next/navigation';
import tools from '@/components/StudentTools.module.css';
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
      <header className={styles.masthead}>
        <div className={styles.scope}>
          <span className={tools.kicker}>{guide.topic}</span>
          <span>
            {guide.programs.map((program) => programNames[program]).join(', ')}
            {guide.term && ` · ${getTermLabel(guide.term)}`}
          </span>
        </div>
        <h2 id={`title-${guide.slug}`} className={tools.sectionTitle}>
          {guide.title}
        </h2>
        <p id={`preview-${guide.slug}`} className={styles.deck}>
          {guide.summary}
        </p>
        <p className={styles.byline}>
          By OMSHub <span aria-hidden> / </span> Reviewed{' '}
          <time dateTime={guide.verifiedOn}>
            {reviewed.format(new Date(guide.verifiedOn))}
          </time>
        </p>
      </header>
      {guide.sections.length > 1 && (
        <nav
          id={`chapters-${guide.slug}`}
          aria-label='In this guide'
          tabIndex={-1}
          className={styles.outline}
        >
          <a className={styles.browse} href={`#chapters-${guide.slug}`}>
            In this guide <IconChevronDown aria-hidden size={18} />
          </a>
          <div className={styles.jumps}>
            {guide.sections.map(({ heading }, index) => (
              <a key={index} href={`#section-${index}-${guide.slug}`}>
                {heading}
              </a>
            ))}
          </div>
        </nav>
      )}
      {guide.sections.map(({ heading, paragraphs }, index) => (
        <section key={index} className={styles.chapter}>
          <h3 id={`section-${index}-${guide.slug}`} tabIndex={-1}>
            {heading}
          </h3>
          {paragraphs.map((paragraph, line) => (
            <p key={line}>{paragraph}</p>
          ))}
          {index === guide.sections.length - 1 && (
            <aside className={styles.evidence} aria-label='Sources'>
              <strong>Sources</strong>
              <ul>
                {guide.sources.map((source, i) => (
                  <li key={i}>{source}</li>
                ))}
              </ul>
            </aside>
          )}
        </section>
      ))}
      <div className={styles.actions}>
        <a href='#documents-index'>Back to index</a>
        <a href={`#guide-${guide.slug}`}>Top of guide</a>
        {guide.related.includes('/costs') && (
          <a href='/costs' rel='noreferrer'>
            Check rates and payment deadlines
          </a>
        )}
        {links.map(({ href, label }) => (
          <a key={href} href={href} rel='noreferrer'>
            {label}
          </a>
        ))}
      </div>
    </article>
  );
}

function GuideSearch({
  query,
  selected,
  topics,
}: {
  query: string;
  selected: string;
  topics: string[];
}) {
  return (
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
      <div className={`${tools.workspace} ${styles.library}`}>
        <h1 className={tools.title}>Student handbook</h1>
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

  const count = `${guides.length} ${guides.length === 1 ? 'guide' : 'guides'}`;
  // A fragment is never sent to the server. Use only numeric positions to pair the two columns.
  const selection = guides
    .map((_, index) => {
      const page = `[data-page="${index}"]`;
      return `.${styles.reading}:has(${page}:target, ${page} :target) [data-entry="${index}"]`;
    })
    .join(', ');

  return (
    <div className={`${tools.workspace} ${styles.library}`}>
      <div className={styles.heading}>
        <h1 className={tools.title}>Student handbook</h1>
        <div className={styles.tools}>
          <a href='/planner' rel='noreferrer'>
            <IconCalendar aria-hidden size={18} />
            Degree planner
          </a>
          <a href='/costs' rel='noreferrer'>
            <IconCurrencyDollar aria-hidden size={18} />
            Tuition and costs
          </a>
        </div>
      </div>
      <div className={styles.reading}>
        {selection && (
          <style>{`${selection} { --active: flex; --paper: var(--st-surface); --weight: 650; --rail: var(--st-gold); }`}</style>
        )}
        <nav
          id='documents-index'
          aria-label='Guide index'
          tabIndex={-1}
          className={styles.index}
        >
          {guides.length > 0 && (
            <a className={styles.browse} href='#documents-index'>
              <IconListCheck aria-hidden size={20} /> Browse {count}
              <IconChevronDown aria-hidden size={18} />
            </a>
          )}
          <div className={styles.directory}>
            <div className={styles.indexTitle}>
              <h2 className={tools.sectionTitle}>Contents</h2>
              <span>{count}</span>
            </div>
            <GuideSearch query={query} selected={selected} topics={topics} />
            {guides.length > 0 && (
              <ul>
                {guides.map(({ slug, topic, title }, index) => (
                  <li key={slug}>
                    {guides[index - 1]?.topic !== topic && (
                      <h3 className={tools.kicker}>{topic}</h3>
                    )}
                    <a
                      data-entry={index}
                      href={`#guide-${slug}`}
                      className={styles.entry}
                      aria-label={title}
                      aria-describedby={`state-${slug} preview-${slug}`}
                    >
                      <span id={`state-${slug}`} className={styles.state}>
                        <span>Current guide.</span>
                      </span>
                      {title}
                      <IconChevronRight size={18} aria-hidden />
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </nav>
        {guides.length > 0 ? (
          <div className={styles.pages}>
            {guides.map((guide, index) => (
              <GuideArticle key={guide.slug} guide={guide} page={index} />
            ))}
          </div>
        ) : (
          <p role='status'>
            No guides match. Try fewer words or choose another topic.
          </p>
        )}
      </div>
    </div>
  );
}
