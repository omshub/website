import { IconSearch, IconX } from '@tabler/icons-react';
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { getTermLabel } from '../schedule/_lib/semesters';
import { courses } from './_lib';
import type { Editor } from './Timeline';
import { catalog } from './storage';
import styles from './planner.module.css';

type Draft = { query: string; courseId: string };

function searchKey(text: string) {
  return text.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export default function CoursePicker({
  plan,
  progress,
  calendar,
  change,
  draft,
  setDraft,
  search,
}: Editor & {
  draft: Draft;
  setDraft: (draft: Draft) => void;
  search: RefObject<HTMLInputElement | null>;
}) {
  const [term, setTerm] = useState(calendar.initial);
  const [browsing, setBrowsing] = useState(false);
  const semester = useRef<HTMLSelectElement>(null);
  const results = useRef<HTMLUListElement>(null);
  const eligible = useMemo(() => {
    const ids = new Set(progress.decisions.flatMap(({ options }) => options));
    return courses.filter(({ id }) => ids.has(id));
  }, [progress]);
  const query = searchKey(draft.query);
  const matches = query
    ? eligible.filter(
        ({ code, id, title }) =>
          searchKey(`${code} ${title}`).includes(query) ||
          searchKey(id).includes(query),
      )
    : eligible;
  const exact =
    query && matches.length > 1
      ? matches.filter(({ title }) => searchKey(title) === query)
      : [];
  const selected = draft.courseId
    ? catalog[draft.courseId]
    : matches.length === 1
      ? matches[0]
      : exact.length === 1
        ? exact[0]
        : undefined;
  const duplicate = plan.items.find(
    ({ courseId }) => courseId === selected?.id,
  );
  const open = Boolean(browsing || draft.query || selected);

  useEffect(() => {
    if (draft.courseId) semester.current?.focus();
  }, [draft]);

  function dismiss() {
    setDraft({ query: '', courseId: '' });
    setBrowsing(false);
    search.current?.focus();
  }

  return (
    <section
      className={styles.picker}
      aria-label='Add a course'
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          event.preventDefault();
          dismiss();
        }
      }}
    >
      <div className={styles.search}>
        <IconSearch aria-hidden size={20} />
        <input
          type='search'
          aria-label='Search courses'
          placeholder='Course code or title'
          autoComplete='off'
          spellCheck={false}
          ref={search}
          value={draft.query}
          onChange={(event) => {
            setBrowsing(false);
            setDraft({ query: event.currentTarget.value, courseId: '' });
          }}
          onKeyDown={(event) => {
            if (
              event.nativeEvent.isComposing ||
              !['ArrowDown', 'Enter'].includes(event.key)
            )
              return;
            event.preventDefault();
            if (selected && (event.key === 'Enter' || !results.current))
              semester.current?.focus();
            else if (open) results.current?.querySelector('button')?.focus();
            else setBrowsing(true);
          }}
        />
        {open ? (
          <button
            type='button'
            aria-label='Cancel course selection'
            onClick={dismiss}
          >
            <IconX aria-hidden size={20} />
          </button>
        ) : (
          <button
            type='button'
            onClick={() => {
              setBrowsing(true);
              search.current?.focus();
            }}
          >
            Browse
          </button>
        )}
      </div>
      {open && (
        <div className={styles.composer}>
          <div className={styles.result} aria-live='polite' aria-atomic='true'>
            {selected ? (
              <>
                <strong>
                  {selected.code} {selected.title}
                </strong>{' '}
                <span>{selected.credits} credits</span>
              </>
            ) : matches.length ? (
              `${matches.length} courses`
            ) : (
              'No match in this track. Try another code or title.'
            )}
            {duplicate && (
              <p>
                Already in {getTermLabel(duplicate.term)}. Edit the course below
                to move it.
              </p>
            )}
          </div>
          {(!selected || exact.length === 1) && matches.length > 0 && (
            <ul
              ref={results}
              className={`${styles.choices} ${styles.results}`}
              aria-label='Matching courses'
            >
              {matches.map(({ id, code, title }) => (
                <li key={id}>
                  <button
                    type='button'
                    onClick={() => setDraft({ query: '', courseId: id })}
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
                    <strong>{code}</strong> {title}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className={styles.add}>
            <label>
              Semester
              <select
                ref={semester}
                value={term}
                onChange={(event) => setTerm(event.currentTarget.value)}
              >
                {calendar.options.map(({ value, label }) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <button
              type='button'
              className={styles.primary}
              disabled={!selected || !!duplicate}
              onClick={() => {
                if (!selected || duplicate) return;
                const item = { courseId: selected.id, term, completed: false };
                change(
                  { ...plan, items: [...plan.items, item] },
                  `Added ${selected.code} to ${getTermLabel(term)}.`,
                );
                dismiss();
              }}
            >
              Add course
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
