'use client';

import { Anchor, Button, Paper, Text, Title } from '@mantine/core';
import { IconChevronDown } from '@tabler/icons-react';
import { studentTools as tools } from '@/components/studentTools';
import type { StudentGuides } from '@/lib/studentResources';
import { getTermLabel } from '../schedule/_lib/semesters';
import { programNames } from '../costs/format';
import GuideSearch from './GuideSearch';
import { searchGuides, searchLimit } from './guideMatches';

const numbered =
  'before:min-w-[2ch] before:flex-none before:text-sm before:font-medium before:text-st-muted before:content-[attr(data-number)]';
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
      className='mx-auto max-w-[69ch] scroll-mt-32 wrap-anywhere max-[52em]:scroll-mt-42 print:m-0 print:max-w-none print:not-first:break-before-page'
      id={`guide-${guide.slug}`}
      aria-labelledby={`title-${guide.slug}`}
      tabIndex={-1}
    >
      <header className='print:break-after-avoid'>
        <div className='flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm text-st-muted'>
          <span className={tools.kicker}>{guide.topic}</span>
          <span>
            {guide.programs.map((program) => programNames[program]).join(', ')}
            {guide.term && ` · ${getTermLabel(guide.term)}`}
          </span>
        </div>
        <Title
          order={2}
          size='h3'
          fw={600}
          id={`title-${guide.slug}`}
          className='my-3 text-balance print:my-[6pt] print:text-[20pt]'
        >
          {guide.title}
        </Title>
        <Text
          id={`preview-${guide.slug}`}
          size='md'
          className='text-pretty print:text-[12pt]'
        >
          {guide.summary}
        </Text>
        <p className={`m-0 mt-3 text-sm text-st-muted ${printBody}`}>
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
          <Anchor
            className='hidden min-h-12 items-center gap-2 max-[52em]:group-not-target/chapters:flex'
            size='sm'
            fw={600}
            href={`#chapters-${guide.slug}`}
          >
            In this guide
            <IconChevronDown className='ms-auto' aria-hidden size={16} />
          </Anchor>
          <div className='grid grid-cols-[repeat(auto-fit,minmax(min(10rem,100%),1fr))] gap-x-4 gap-y-2 max-[52em]:grid-cols-1 max-[52em]:py-2 max-[52em]:group-not-target/chapters:hidden'>
            {guide.sections.map(({ heading }, index) => (
              <Anchor
                key={index}
                size='sm'
                fw={600}
                data-number={String(index + 1).padStart(2, '0')}
                className={`${numbered} flex min-h-11 items-baseline gap-2 max-[52em]:items-center`}
                href={`#section-${index}-${guide.slug}`}
              >
                {heading}
              </Anchor>
            ))}
          </div>
        </nav>
      )}
      {guide.sections.map(({ heading, paragraphs }, index) => (
        <section
          key={index}
          className='mt-8 max-[52em]:mt-6 print:mt-[10pt] print:last-of-type:break-inside-avoid print:last-of-type:[&>p:last-of-type]:break-after-avoid'
        >
          <Title
            order={3}
            size='lg'
            fw={600}
            id={`section-${index}-${guide.slug}`}
            tabIndex={-1}
            data-number={String(index + 1).padStart(2, '0')}
            className={`${numbered} flex items-baseline gap-3 text-balance print:break-after-avoid print:text-[12pt] print:before:hidden`}
          >
            {heading}
          </Title>
          {paragraphs.map((paragraph, line) => (
            <p
              className={`m-0 mt-3 leading-relaxed text-pretty ${printBody}`}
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
      <div className='mt-4 flex flex-wrap gap-x-4 print:hidden [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center [&_a]:text-sm [&_a]:font-semibold'>
        <Anchor href='#documents-index'>Back to index</Anchor>
        <Anchor href={`#guide-${guide.slug}`}>Top of guide</Anchor>
        {guide.related.includes('/costs') && (
          <Anchor href='/costs' rel='noreferrer'>
            Check rates and payment deadlines
          </Anchor>
        )}
        {related.map(({ href, label }) => (
          <Anchor key={href} href={href} rel='noreferrer'>
            {label}
          </Anchor>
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
      <Paper p='xl' radius='lg' withBorder>
        <Text role='alert'>Student guides are temporarily unavailable.</Text>
        <Button component='a' href='/documents' variant='default' mt='md'>
          Try again
        </Button>
      </Paper>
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
    <>
      <GuideSearch
        key={JSON.stringify([query, selected])}
        library={library.guides}
        guides={guides}
        topics={topics}
        query={query}
        selected={selected}
      />
      {guides.length > 0 ? (
        <Paper
          radius='lg'
          withBorder
          className='p-4 sm:p-8
          [&:has(:target)>article:not(:target):not(:has(:target))]:hidden
          [&:not(:has(:target))>article+article]:hidden print:[&:not(:has(:target))>article+article]:block
          print:border-0 print:bg-white print:p-0 print:text-[10pt] print:text-black'
        >
          {guides.map((guide) => (
            <GuideArticle key={guide.slug} guide={guide} />
          ))}
        </Paper>
      ) : (
        <Text role='status'>
          No guides match. Try fewer words or choose another topic.
        </Text>
      )}
    </>
  );
}
