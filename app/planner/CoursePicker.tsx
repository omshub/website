import {
  IconBookmark,
  IconBookmarkFilled,
  IconCheck,
  IconGripVertical,
  IconSearch,
  IconX,
} from '@tabler/icons-react';
import { useMemo, useRef, useState, type RefObject } from 'react';
import tools from '@/components/StudentTools.module.css';
import { getTermLabel } from '../schedule/_lib/semesters';
import { courses } from './_lib';
import { formerIds } from './_lib/courses';
import { courseHours } from './_lib/workload';
import type { Editor } from './Timeline';
import styles from './planner.module.css';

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
      className={styles.picker}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          reset();
          clearPreferred();
        }
      }}
    >
      <div className={styles.timelineHeading}>
        <h2 id='explore' className={tools.sectionTitle}>
          Explore courses
        </h2>
        <div className={styles.actions}>
          <button
            type='button'
            aria-pressed={!!selection}
            onClick={(event) => selectCourses(event.currentTarget)}
          >
            Select courses
          </button>
          <button
            type='button'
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
          </button>
        </div>
      </div>
      {preferred && (
        <div className={styles.actions}>
          <strong>Choosing for {getTermLabel(preferred)}</strong>
          <button type='button' onClick={clearPreferred}>
            Clear semester
          </button>
        </div>
      )}
      <div className={styles.filters}>
        <div>
          <label htmlFor='search-courses'>Search courses</label>
          <span className={styles.search}>
            <IconSearch aria-hidden size={20} />
            <input
              id='search-courses'
              type='search'
              placeholder='Try CS 6515 or a title…'
              name='course'
              autoComplete='off'
              spellCheck={false}
              ref={search}
              value={query}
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
            {query && (
              <button
                type='button'
                aria-label='Clear search'
                onClick={() => {
                  setQuery('');
                  search.current?.focus();
                }}
              >
                <IconX aria-hidden size={20} />
              </button>
            )}
          </span>
        </div>
        <label>
          Missing requirement
          <select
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
          </select>
        </label>
      </div>
      <p className={styles.caption} aria-live='polite'>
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
          className={styles.results}
          ref={results}
          aria-label='Matching courses'
        >
          {visible.map(({ id, code, title, credits }) => {
            const inList = shortlist.includes(id);
            const term = scheduled.get(id);
            const selected = selection?.has(id) ?? courseId === id;
            return (
              <li key={id}>
                <button
                  type='button'
                  className={styles.result}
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
                    <strong>{code}</strong> {title}
                  </span>
                  <span>
                    {credits} credits · {courseHours(workloads[id])}
                  </span>
                  <span>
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
                </button>
                {selection && selected && (
                  <button
                    type='button'
                    className={styles.grip}
                    aria-label={`Move ${selection.size} selected from ${code}`}
                    {...placement.grip(id)}
                  >
                    <IconGripVertical aria-hidden size={18} />
                  </button>
                )}
                {!selection && !term && (
                  <button
                    type='button'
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
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <div className={styles.actions}>
        {matches.length > 6 && (
          <button
            type='button'
            onClick={() => {
              if (expanded) search.current?.focus();
              setExpanded(!expanded);
            }}
          >
            {expanded ? 'Show fewer' : `Show all ${matches.length} courses`}
          </button>
        )}
        {(query || saved || group) && (
          <button type='button' onClick={reset}>
            Reset filters
          </button>
        )}
      </div>
    </section>
  );
}
