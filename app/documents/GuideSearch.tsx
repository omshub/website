import { useMounted } from '@mantine/hooks';
import {
  IconBook,
  IconChevronDown,
  IconChevronRight,
  IconFileText,
  IconSearch,
} from '@tabler/icons-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { StudentGuides } from '@/lib/studentResourceFields';
import { searchGuides, searchLimit, type Suggestion } from './guideMatches';
import styles from './documents.module.css';

type Guides = StudentGuides['guides'];
type Props = {
  library: Guides;
  guides: Guides;
  topics: string[];
  query: string;
  selected: string;
};

function highlight(text: string, pattern: RegExp | null) {
  if (!pattern) return text;
  return text
    .split(pattern)
    .map((part, i) => (i % 2 ? <mark key={i}>{part}</mark> : part));
}

function suggestions(library: Guides, query: string, topic: string) {
  const { guides, sections, words } = searchGuides(library, query, topic);
  const titles: Suggestion[] = guides.map((guide) => ({
    guide,
    id: `guide-${guide.slug}`,
    title: guide.title,
    detail: guide.topic,
  }));
  if (words.length) {
    const titleMatch = (row: Suggestion) =>
      Number(words.every((word) => row.title.toLowerCase().includes(word)));
    titles.sort((a, b) => titleMatch(b) - titleMatch(a));
    sections.sort((a, b) => titleMatch(b) - titleMatch(a));
  }
  const terms = words.map((word) =>
    word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
  );
  return {
    rows: titles.concat(sections),
    sectionStart: titles.length,
    pattern: terms.length ? new RegExp(`(${terms.join('|')})`, 'gi') : null,
  };
}

export default function GuideSearch({
  library,
  guides,
  topics,
  query,
  selected,
}: Props) {
  const mounted = useMounted();
  const input = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(query);
  const [topic, setTopic] = useState(selected);
  const [cursor, setCursor] = useState<number | null>(null);
  const open = cursor !== null;
  const results = useMemo(
    () => (open ? suggestions(library, value, topic) : null),
    [open, library, value, topic],
  );
  const active = open ? results?.rows[cursor] : undefined;
  const count = mounted ? library.length : guides.length;
  const browse = `Browse ${count} ${count === 1 ? 'guide' : 'guides'}`;

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (
        event.code !== 'KeyG' ||
        !event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.defaultPrevented ||
        event.isComposing
      )
        return;
      if (
        event.target instanceof HTMLElement &&
        event.target.closest(
          'input,textarea,select,[contenteditable],[role="dialog"]',
        )
      )
        return;
      event.preventDefault();
      input.current?.focus();
    }
    document.addEventListener('keydown', shortcut);
    return () => document.removeEventListener('keydown', shortcut);
  }, []);

  function browseTopic(name: string) {
    setTopic(name);
    setValue('');
    setCursor(0);
    input.current?.focus();
  }

  return (
    <nav
      className={styles.index}
      id='documents-index'
      aria-label='Guide index'
      tabIndex={-1}
    >
      <form
        action='/documents'
        method='get'
        role='search'
        aria-label='Student guides'
        onSubmit={(event) => {
          event.preventDefault();
          setCursor(0);
        }}
      >
        <div className={styles.field}>
          <IconSearch aria-hidden size={22} />
          <input
            ref={input}
            name='q'
            type='search'
            role={mounted ? 'combobox' : undefined}
            aria-label='Search guides'
            aria-keyshortcuts={mounted ? 'Alt+G' : undefined}
            aria-autocomplete={mounted ? 'list' : undefined}
            aria-expanded={mounted ? open : undefined}
            aria-controls={open ? 'guide-results' : undefined}
            aria-activedescendant={active ? `result-${active.id}` : undefined}
            value={value}
            autoComplete='off'
            maxLength={searchLimit}
            placeholder={
              topic ? `Search ${topic}` : 'Search guides and sections'
            }
            onFocus={() => setCursor(0)}
            onClick={() => {
              if (!open) setCursor(0);
            }}
            onBlur={() => setCursor(null)}
            onChange={(event) => {
              setValue(event.currentTarget.value);
              setCursor(0);
            }}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return;
              if (event.key === 'Enter' && active) {
                event.preventDefault();
                document.getElementById(`result-${active.id}`)?.click();
                return;
              }
              if (event.key === 'Escape' && open) {
                event.preventDefault();
                setCursor(null);
              }
              if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
              event.preventDefault();
              if (!open || !results?.rows.length) {
                setCursor(0);
                return;
              }
              const n = results.rows.length;
              const next =
                (cursor + (event.key === 'ArrowDown' ? 1 : -1) + n) % n;
              setCursor(next);
              document
                .getElementById(`result-${results.rows[next].id}`)
                ?.scrollIntoView?.({ block: 'nearest' });
            }}
          />
          {selected && <input type='hidden' name='topic' value={selected} />}
          {mounted && !open && !value && <kbd aria-hidden>Alt + G</kbd>}
          {results && (
            <div
              className={styles.popup}
              onMouseDown={(event) => event.preventDefault()}
            >
              <div
                id='guide-results'
                role='listbox'
                aria-label='Handbook matches'
                key={`${topic}:${value}`}
              >
                {results.rows.map(({ guide, id, title, detail }, i) => (
                  <div key={id} role='presentation'>
                    {i === 0 && (
                      <div className={styles.group}>{topic || 'Guides'}</div>
                    )}
                    {i === results.sectionStart && (
                      <div className={styles.group}>Jump to a section</div>
                    )}
                    <a
                      role='option'
                      tabIndex={-1}
                      id={`result-${id}`}
                      aria-selected={i === cursor}
                      className={styles.option}
                      href={`${guides.includes(guide) ? '' : '/documents'}#${id}`}
                      onClick={() => {
                        setCursor(null);
                        setValue('');
                        setTopic('');
                      }}
                    >
                      {i < results.sectionStart ? (
                        <IconBook aria-hidden size={20} />
                      ) : (
                        <IconFileText aria-hidden size={20} />
                      )}
                      <span>
                        <strong>{highlight(title, results.pattern)}</strong>
                        <small>{highlight(detail, results.pattern)}</small>
                      </span>
                      <IconChevronRight aria-hidden size={17} />
                    </a>
                  </div>
                ))}
              </div>
              {results.rows.length ? (
                <div className={styles.hints} aria-hidden>
                  <span>
                    <kbd>↑</kbd> <kbd>↓</kbd> Move
                  </span>
                  <span>
                    <kbd>Enter</kbd> Open
                  </span>
                  <span>
                    <kbd>Esc</kbd> Close
                  </span>
                </div>
              ) : (
                <p role='status'>
                  No matches. Try a shorter phrase or a topic below.
                </p>
              )}
            </div>
          )}
        </div>
        {mounted ? (
          <button type='button' onClick={() => browseTopic('')}>
            {browse}
            <IconChevronDown aria-hidden size={18} />
          </button>
        ) : (
          count > 0 && (
            <details className={styles.directory}>
              <summary>
                {browse}
                <IconChevronDown aria-hidden size={18} />
              </summary>
              <ul>
                {guides.map((guide) => (
                  <li key={guide.slug}>
                    <a
                      href={`#guide-${guide.slug}`}
                      aria-describedby={`preview-${guide.slug}`}
                    >
                      {guide.title}
                    </a>
                  </li>
                ))}
              </ul>
            </details>
          )
        )}
      </form>
      <div className={styles.topics}>
        {topics.map((name) => (
          <a
            key={name}
            href={`/documents?topic=${encodeURIComponent(name)}`}
            onClick={(event) => {
              if (
                event.metaKey ||
                event.ctrlKey ||
                event.shiftKey ||
                event.altKey
              )
                return;
              event.preventDefault();
              browseTopic(name);
            }}
          >
            {name}
          </a>
        ))}
        {(query || selected) && <a href='/documents'>Clear filters</a>}
      </div>
    </nav>
  );
}
