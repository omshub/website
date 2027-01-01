'use client';

import {
  IconCalendar,
  IconChevronDown,
  IconCurrencyDollar,
} from '@tabler/icons-react';
import { studentTools as tools } from '@/components/studentTools';
import type { StudentGuides } from '@/lib/studentResources';
import { getTermLabel } from '../schedule/_lib/semesters';
import GuideSearch from './GuideSearch';
import { programNames, searchGuides, searchLimit } from './guideMatches';

const libraryFrame = `${tools.workspace} wrap-anywhere [&_svg]:shrink-0 [&_a]:underline-offset-[0.2em] [&_a:hover]:decoration-2`;
const links =
  'flex flex-wrap items-center gap-y-2 [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center [&_a]:gap-2 [&_a]:text-st-link [&_a]:font-[550] [&_a]:text-[0.9375rem]';
const numbered =
  'before:min-w-[2ch] before:flex-none before:font-st-serif before:font-normal before:text-st-muted before:leading-none before:content-[attr(data-number)]';
const printBody =
  'print:mt-[5pt] print:text-[10pt] print:leading-[1.4] print:[orphans:3] print:[widows:3]';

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
  const related = destinations.filter(({ href }) =>
    guide.related.includes(href),
  );
  return (
    <article
      className='mx-auto max-w-[69ch] scroll-mt-32 max-[52em]:scroll-mt-42 print:m-0 print:max-w-none print:not-first:break-before-page'
      id={`guide-${guide.slug}`}
      aria-labelledby={`title-${guide.slug}`}
      tabIndex={-1}
    >
      <header className='print:break-after-avoid'>
        <div className='flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-sm text-st-muted max-[52em]:gap-x-4 max-[52em]:gap-y-1 max-[52em]:text-[0.8125rem]'>
          <span className={tools.kicker}>{guide.topic}</span>
          <span>
            {guide.programs.map((program) => programNames[program]).join(', ')}
            {guide.term && ` · ${getTermLabel(guide.term)}`}
          </span>
        </div>
        <h2
          id={`title-${guide.slug}`}
          className='mx-0 my-3.5 font-st-serif text-[clamp(1.875rem,3.2vw,2.625rem)] leading-[1.12] font-normal tracking-[-0.02em] print:my-[6pt] print:text-[20pt]'
        >
          {guide.title}
        </h2>
        <p
          id={`preview-${guide.slug}`}
          className='m-0 font-st-serif text-[clamp(1.1875rem,1.6vw,1.375rem)] leading-[1.45] text-pretty print:text-[12pt]'
        >
          {guide.summary}
        </p>
        <p
          className={`m-0 mt-4 text-sm text-st-muted max-[52em]:text-[0.8125rem] ${printBody}`}
        >
          By OMSHub{' '}
          <span className='mx-1' aria-hidden>
            {' '}
            /{' '}
          </span>{' '}
          Reviewed{' '}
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
          className='group/chapters mt-6 border-y border-st-line py-4 max-[52em]:mt-4 max-[52em]:py-0 print:hidden'
        >
          <a
            className='hidden min-h-14 items-center gap-2 font-semibold text-st-link max-[52em]:group-not-target/chapters:flex'
            href={`#chapters-${guide.slug}`}
          >
            In this guide{' '}
            <IconChevronDown className='ms-auto' aria-hidden size={18} />
          </a>
          <div className='grid grid-cols-[repeat(auto-fit,minmax(min(10rem,100%),1fr))] gap-x-4 gap-y-2 max-[52em]:grid-cols-1 max-[52em]:py-2 max-[52em]:group-not-target/chapters:hidden'>
            {guide.sections.map(({ heading }, index) => (
              <a
                key={index}
                data-number={String(index + 1).padStart(2, '0')}
                className={`${numbered} flex min-h-11 items-baseline gap-2 text-sm leading-[1.4] font-[550] text-st-link before:text-lg max-[52em]:items-center max-[52em]:text-[0.9375rem]`}
                href={`#section-${index}-${guide.slug}`}
              >
                {heading}
              </a>
            ))}
          </div>
        </nav>
      )}
      {guide.sections.map(({ heading, paragraphs }, index) => (
        <section
          key={index}
          className='mt-8 max-[52em]:mt-6 print:mt-[10pt] print:last-of-type:break-inside-avoid print:last-of-type:[&>p:last-of-type]:break-after-avoid'
        >
          <h3
            id={`section-${index}-${guide.slug}`}
            tabIndex={-1}
            data-number={String(index + 1).padStart(2, '0')}
            className={`${numbered} m-0 flex items-baseline gap-3 text-xl leading-[1.35] font-[650] text-balance before:text-2xl print:break-after-avoid print:text-[12pt] print:before:hidden`}
          >
            {heading}
          </h3>
          {paragraphs.map((paragraph, line) => (
            <p
              className={`m-0 mt-3.5 leading-[1.7] text-pretty ${printBody}`}
              key={line}
            >
              {paragraph}
            </p>
          ))}
          {index === guide.sections.length - 1 && (
            <aside
              className={`mt-8 border-t border-st-line pt-4 text-sm text-st-muted print:break-inside-avoid ${printBody}`}
              aria-label='Sources'
            >
              <strong>Sources</strong>
              <ul className='m-0 mt-2 pl-5'>
                {guide.sources.map((source, i) => (
                  <li key={i}>{source}</li>
                ))}
              </ul>
            </aside>
          )}
        </section>
      ))}
      <div className={`${links} mt-4 gap-x-4 print:hidden`}>
        <a href='#documents-index'>Back to index</a>
        <a href={`#guide-${guide.slug}`}>Top of guide</a>
        {guide.related.includes('/costs') && (
          <a href='/costs' rel='noreferrer'>
            Check rates and payment deadlines
          </a>
        )}
        {related.map(({ href, label }) => (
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
      <div className={libraryFrame}>
        <h1 className={tools.title}>Student handbook</h1>
        <p role='alert'>Student guides are temporarily unavailable.</p>
        <a
          className='inline-flex min-h-11 items-center font-[550] text-st-link'
          href='/documents'
        >
          Try again
        </a>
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
    <div className={libraryFrame}>
      <div className='mx-auto flex max-w-[58rem] flex-wrap items-center justify-between gap-x-6 gap-y-2 max-[52em]:gap-x-4 max-[52em]:gap-y-1 max-[52em]:pb-2 print:hidden'>
        <h1 className={tools.title}>Student handbook</h1>
        <div
          className={`${links} gap-x-6 max-[52em]:gap-x-4 max-[52em]:[&_a]:gap-1 max-[52em]:[&_a]:text-sm`}
        >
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
        <div
          className='mx-auto min-w-0 max-w-[58rem] rounded-b-[0.625rem] border-t-4 border-st-gold bg-st-surface px-[clamp(1.5rem,4vw,3.5rem)] py-[clamp(1.5rem,3vw,2.5rem)]
          max-[52em]:-mx-4 max-[52em]:px-4 max-[52em]:pt-5 max-[52em]:pb-8
          [&:has(:target)>article:not(:target):not(:has(:target))]:hidden
          [&:not(:has(:target))>article+article]:hidden print:[&:not(:has(:target))>article+article]:block
          print:m-0 print:max-w-none print:border-0 print:bg-white print:p-0 print:text-[10pt] print:text-black'
        >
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
