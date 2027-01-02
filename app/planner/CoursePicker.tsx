import { ActionIcon, Button, TextInput } from '@mantine/core';
import {
  IconBookmark,
  IconBookmarkFilled,
  IconCheck,
  IconSearch,
  IconX,
} from '@tabler/icons-react';
import { useMemo, useRef, useState, type RefObject } from 'react';
import { studentTools as tools } from '@/components/studentTools';
import { getTermLabel } from '../schedule/_lib/semesters';
import { courses } from './_lib';
import { formerIds } from './_lib/courses';
import { courseHours } from './_lib/workload';
import type { Editor } from './Timeline';
import {
  actions,
  DragHandle,
  PlanButton,
  PlanLabel,
  PlanSelect,
} from './PlannerControls';

function searchKey(text: string) {
  return text.toLowerCase().replace(/[^a-z0-9]/g, '');
}

const index = courses.map((course) => ({
  ...course,
  keys: [course.id, course.code, course.title].map(searchKey),
  aliases: Object.keys(formerIds)
    .filter((id) => formerIds[id] === course.id)
    .map(searchKey),
}));

export default function CoursePicker({
  plan,
  progress,
  change,
  search,
  courseId,
  select,
  selectCourses,
  placement,
  preferred,
  clearPreferred,
  workloads,
}: Editor & {
  search: RefObject<HTMLInputElement | null>;
  clearPreferred: () => void;
  selectCourses: (button: HTMLButtonElement) => void;
}) {
  const [query, setQuery] = useState('');
  const [requirement, setRequirement] = useState('');
  const [saved, setSaved] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const results = useRef<HTMLUListElement>(null);
  const shortlist = plan.shortlist ?? [];
  const { selection } = placement;
  const open = progress.decisions.filter(
    ({ matched, required }) => matched.length < required,
  );
  const group = open.find(({ id }) => id === requirement);
  const eligible = useMemo(
    () => new Set(progress.decisions.flatMap(({ options }) => options)),
    [progress],
  );
  const scheduled = new Map(
    plan.items.map(({ courseId, term }) => [courseId, term]),
  );
  const key = searchKey(query);
  const matches = index.filter(
    ({ id, keys, aliases }) =>
      (saved ? shortlist.includes(id) : eligible.has(id)) &&
      (!group || (group.options.includes(id) && !scheduled.has(id))) &&
      (!key ||
        keys.some((field) => field.includes(key)) ||
        aliases.includes(key)),
  );
  const visible = expanded ? matches : matches.slice(0, 6);

  function reset() {
    setQuery('');
    setSaved(false);
    setRequirement('');
    setExpanded(false);
    search.current?.focus();
  }

  return (
    <section
      aria-labelledby='explore'
      className='min-w-0 print:hidden'
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          reset();
          clearPreferred();
        }
      }}
    >
      <div className='flex flex-wrap items-center justify-between gap-2 mb-3'>
        <h2 id='explore' className={tools.sectionTitle}>
          Explore courses
        </h2>
        <div className={actions}>
          <PlanButton
            aria-pressed={!!selection}
            onClick={(event) => selectCourses(event.currentTarget)}
          >
            Select courses
          </PlanButton>
          <PlanButton
            aria-pressed={saved}
            onClick={() => {
              setSaved(!saved);
              setRequirement('');
              setExpanded(false);
            }}
          >
            {saved ? (
              <IconBookmarkFilled size={18} aria-hidden />
            ) : (
              <IconBookmark size={18} aria-hidden />
            )}{' '}
            Shortlist ({shortlist.length})
          </PlanButton>
        </div>
      </div>
      {preferred && (
        <div className={actions}>
          <strong>Choosing for {getTermLabel(preferred)}</strong>
          <PlanButton onClick={clearPreferred}>Clear semester</PlanButton>
        </div>
      )}
      <div className='mb-4 grid md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] *:min-w-0 gap-4'>
        <TextInput
          id='search-courses'
          label='Search courses'
          size='md'
          radius='md'
          classNames={{
            input:
              'min-h-12 scroll-mt-32! [&::-webkit-search-cancel-button]:hidden',
          }}
          type='search'
          placeholder='Try CS 6515 or a title…'
          name='course'
          autoComplete='off'
          spellCheck={false}
          ref={search}
          value={query}
          leftSection={<IconSearch aria-hidden size={20} />}
          rightSectionWidth={48}
          rightSectionPointerEvents='all'
          rightSection={
            query && (
              <ActionIcon
                variant='subtle'
                size={44}
                aria-label='Clear search'
                onClick={() => {
                  setQuery('');
                  search.current?.focus();
                }}
              >
                <IconX aria-hidden size={20} />
              </ActionIcon>
            )
          }
          onChange={(event) => {
            setQuery(event.currentTarget.value);
            setExpanded(false);
          }}
          onKeyDown={(event) => {
            if (
              event.nativeEvent.isComposing ||
              !['ArrowDown', 'Enter'].includes(event.key)
            )
              return;
            event.preventDefault();
            const exact = matches.filter(({ keys }) => keys.includes(key));
            const match =
              matches.length === 1
                ? matches[0]
                : exact.length === 1
                  ? exact[0]
                  : undefined;
            if (event.key === 'Enter' && match) select(match.id);
            else results.current?.querySelector('button')?.focus();
          }}
        />
        <PlanLabel>
          Missing requirement
          <PlanSelect
            value={group?.id ?? ''}
            onChange={(event) => {
              setRequirement(event.currentTarget.value);
              setSaved(false);
              setExpanded(false);
            }}
          >
            <option value=''>All requirements</option>
            {open.map(({ id, label, matched, required }) => (
              <option key={id} value={id}>
                {label} ({required - matched.length} left)
              </option>
            ))}
          </PlanSelect>
        </PlanLabel>
      </div>
      <p className='m-0 text-sm/normal text-st-muted' aria-live='polite'>
        {!matches.length
          ? saved && !shortlist.length
            ? 'Shortlist a course to compare it later.'
            : 'No match in this track. Try another code or title.'
          : `${matches.length} ${matches.length === 1 ? 'course' : 'courses'}.`}{' '}
        {selection
          ? 'Select across searches. Drag a handle or choose Place.'
          : 'Select one to compare semesters. Shortlisting adds no hours, credits or fees.'}
      </p>
      {visible.length > 0 && (
        <ul
          className='mx-0 my-3 list-none p-0'
          ref={results}
          aria-label='Matching courses'
        >
          {visible.map(({ id, code, title, credits }) => {
            const inList = shortlist.includes(id);
            const term = scheduled.get(id);
            const selected = selection?.has(id) ?? courseId === id;
            return (
              <li
                className='flex items-center gap-2 border-0 border-b border-solid border-st-line py-2'
                key={id}
              >
                <Button
                  variant={selected ? 'light' : 'subtle'}
                  size='md'
                  flex={1}
                  miw={0}
                  h='auto'
                  mih={48}
                  radius='md'
                  py={8}
                  ta='left'
                  fw={500}
                  className='touch-manipulation px-2 max-[38rem]:px-1'
                  classNames={{
                    label:
                      'grid! w-full grid-cols-1 items-center gap-x-2 gap-y-0.5 whitespace-normal! leading-normal text-st-ink sm:grid-cols-[minmax(0,1fr)_auto] sm:[&>span:first-child]:col-span-full',
                  }}
                  aria-pressed={selected}
                  onClick={() => select(id)}
                  onKeyDown={(event) => {
                    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')
                      return;
                    event.preventDefault();
                    const item = event.currentTarget.parentElement;
                    const next =
                      event.key === 'ArrowDown'
                        ? item?.nextElementSibling
                        : item?.previousElementSibling;
                    if (next) next.querySelector('button')?.focus();
                    else if (event.key === 'ArrowUp') search.current?.focus();
                  }}
                >
                  <span>
                    <strong className='mr-1.5 text-st-brand'>{code}</strong>{' '}
                    {title}
                  </span>
                  <span className='text-sm/normal text-st-muted'>
                    {credits} credits · {courseHours(workloads[id])}
                  </span>
                  <span className='flex items-center gap-1 text-sm/normal font-[650] text-st-link'>
                    {selected ? (
                      <>
                        <IconCheck size={17} aria-hidden />{' '}
                        {selection ? 'Selected' : 'Comparing'}
                      </>
                    ) : term ? (
                      `In ${getTermLabel(term)}`
                    ) : selection ? (
                      'Select'
                    ) : (
                      'Compare'
                    )}
                  </span>
                </Button>
                {selection && selected && (
                  <DragHandle
                    aria-label={`Move ${selection.size} selected from ${code}`}
                    {...placement.grip(id)}
                  />
                )}
                {!selection && !term && (
                  <ActionIcon
                    variant={inList ? 'light' : 'subtle'}
                    size={48}
                    aria-label={`Shortlist ${code}`}
                    aria-pressed={inList}
                    onClick={() => {
                      const next = inList
                        ? shortlist.filter((entry) => entry !== id)
                        : [...shortlist, id];
                      change(
                        { ...plan, shortlist: next },
                        `${code} ${inList ? 'removed from' : 'added to'} shortlist.`,
                      );
                      if (saved) search.current?.focus();
                    }}
                  >
                    {inList ? (
                      <IconBookmarkFilled aria-hidden size={21} />
                    ) : (
                      <IconBookmark aria-hidden size={21} />
                    )}
                  </ActionIcon>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <div className={actions}>
        {matches.length > 6 && (
          <PlanButton
            onClick={() => {
              if (expanded) search.current?.focus();
              setExpanded(!expanded);
            }}
          >
            {expanded ? 'Show fewer' : `Show all ${matches.length} courses`}
          </PlanButton>
        )}
        {(query || saved || group) && (
          <PlanButton onClick={reset}>Reset filters</PlanButton>
        )}
      </div>
    </section>
  );
}
