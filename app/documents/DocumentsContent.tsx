'use client';

import {
  IconCalendar,
  IconChevronDown,
  IconCurrencyDollar,
} from '@tabler/icons-react';
import tools from '@/components/StudentTools.module.css';
import type { StudentGuides } from '@/lib/studentResources';
import { getTermLabel } from '../schedule/_lib/semesters';
import GuideSearch from './GuideSearch';
import { programNames, searchGuides, searchLimit } from './guideMatches';
import styles from './documents.module.css';

type Guide = StudentGuides['guides'][number];
export type Filters = { q?: string | string[]; topic?: string | string[] };

const destinations = [
  { href: '/schedule', label: 'Course schedule' },
  { href: '/course', label: 'Course catalog' },
  { href: '/recents', label: 'Recent reviews' },
] as const;
const reviewed = new Intl.DateTimeFormat('en-US', {
  dateStyle: 'long',
  timeZone: 'UTC',
});

function GuideArticle({ guide }: { guide: Guide }) {
  const links = destinations.filter(({ href }) => guide.related.includes(href));
  return (
    <article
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

export default function DocumentsContent({
  q,
  topic,
  library,
}: Filters & { library: StudentGuides | null }) {
  if (!library) {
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
  const { guides } = searchGuides(library.guides, query, selected);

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
      <GuideSearch
        key={JSON.stringify([query, selected])}
        library={library.guides}
        guides={guides}
        topics={topics}
        query={query}
        selected={selected}
      />
      {guides.length > 0 ? (
        <div className={styles.pages}>
          {guides.map((guide) => (
            <GuideArticle key={guide.slug} guide={guide} />
          ))}
        </div>
      ) : (
        <p role='status'>
          No guides match. Try fewer words or choose another topic.
        </p>
      )}
    </div>
  );
}
