import {
  Anchor,
  Button,
  Combobox,
  type ComboboxOptionProps,
  Kbd,
  Paper,
  polymorphic,
  TextInput,
  useCombobox,
} from '@mantine/core';
import { useMounted } from '@mantine/hooks';
import {
  IconBook,
  IconCalendar,
  IconChevronDown,
  IconChevronRight,
  IconCurrencyDollar,
  IconFileText,
  IconSearch,
} from '@tabler/icons-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { StudentGuides } from '@/lib/studentResourceFields';
import { searchGuides, searchLimit, type Suggestion } from './guideMatches';

const GuideOption = polymorphic<'div', ComboboxOptionProps>(Combobox.Option);
const browseControl = {
  size: 'md',
  variant: 'default',
  className: 'max-[42em]:w-full [&::-webkit-details-marker]:hidden',
  rightSection: <IconChevronDown aria-hidden size={16} />,
} as const;
const hint = 'px-3 py-2 text-sm text-st-muted';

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
  const combobox = useCombobox();
  const open = combobox.dropdownOpened;
  const [cursor, setCursor] = useState(0);
  const results = useMemo(
    () => (open ? suggestions(library, value, topic) : null),
    [open, library, value, topic],
  );
  const active = results?.rows[cursor];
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

  function showResults() {
    combobox.openDropdown();
    combobox.updateSelectedOptionIndex(0);
    setCursor(0);
  }

  function browseTopic(name: string) {
    setTopic(name);
    setValue('');
    showResults();
    input.current?.focus();
  }

  return (
    <Paper
      component='nav'
      p='md'
      radius='lg'
      withBorder
      mb='xl'
      className='wrap-anywhere print:hidden [&_svg]:shrink-0'
      id='documents-index'
      aria-label='Guide index'
      tabIndex={-1}
    >
      <form
        className='flex items-end gap-3 max-[42em]:flex-col max-[42em]:items-stretch'
        action='/documents'
        method='get'
        role='search'
        aria-label='Student guides'
        onSubmit={(event) => {
          event.preventDefault();
          showResults();
        }}
      >
        <Combobox
          store={combobox}
          withinPortal={false}
          dropdownPadding={0}
          offset={8}
          size='md'
          shadow='lg'
          onOptionSubmit={() => {
            combobox.closeDropdown();
            setValue('');
            setTopic('');
          }}
        >
          <Combobox.DropdownTarget>
            <TextInput
              id='guide-search'
              label='Search guides'
              size='md'
              className='min-w-0 flex-1 self-start max-[42em]:w-full'
              classNames={{ input: 'max-[42em]:pr-4' }}
              leftSection={<IconSearch aria-hidden size={16} />}
              leftSectionPointerEvents='none'
              rightSection={
                mounted && !open && !value ? (
                  <Kbd aria-hidden className='max-[42em]:hidden'>
                    Alt + G
                  </Kbd>
                ) : null
              }
              rightSectionWidth={88}
              rightSectionPointerEvents='none'
              ref={input}
              name='q'
              type='search'
              role={mounted ? 'combobox' : undefined}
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
              onFocus={showResults}
              onClick={() => {
                if (!open) showResults();
              }}
              onBlur={() => combobox.closeDropdown()}
              onChange={(event) => {
                setValue(event.currentTarget.value);
                showResults();
              }}
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing) return;
                if (event.key === 'Enter' && active) {
                  event.preventDefault();
                  combobox.clickSelectedOption();
                  return;
                }
                if (event.key === 'Escape' && open) {
                  event.preventDefault();
                  combobox.closeDropdown();
                  return;
                }
                if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')
                  return;
                event.preventDefault();
                if (!active) {
                  showResults();
                  return;
                }
                if (event.key === 'ArrowDown') combobox.selectNextOption();
                else combobox.selectPreviousOption();
                setCursor(combobox.getSelectedOptionIndex());
              }}
            />
          </Combobox.DropdownTarget>
          {selected && <Combobox.HiddenInput name='topic' value={selected} />}
          {results && (
            <Combobox.Dropdown
              className='overflow-hidden'
              onMouseDown={(event) => event.preventDefault()}
            >
              <Combobox.Options
                id='guide-results'
                className='max-h-[min(25rem,48dvh)] overflow-y-auto overscroll-contain p-1.5'
                aria-label='Handbook matches'
                key={`${topic}:${value}`}
              >
                {results.rows.map(({ guide, id, title, detail }, i) => (
                  <div key={id} role='presentation'>
                    {i === 0 && <div className={hint}>{topic || 'Guides'}</div>}
                    {i === results.sectionStart && (
                      <div className={hint}>Jump to a section</div>
                    )}
                    <GuideOption
                      component='a'
                      value={id}
                      tabIndex={-1}
                      id={`result-${id}`}
                      selected={i === cursor}
                      aria-selected={i === cursor}
                      className='flex scroll-m-0! items-center gap-3 rounded-md p-3 leading-snug text-st-ink no-underline hover:bg-st-subtle aria-selected:bg-st-subtle
                        max-[42em]:gap-2 max-[42em]:p-2 max-[42em]:text-sm [&_svg]:text-st-link
                        [&_mark]:bg-transparent [&_mark]:font-bold [&_mark]:text-st-link'
                      href={`${guides.includes(guide) ? '' : '/documents'}#${id}`}
                    >
                      {i < results.sectionStart ? (
                        <IconBook aria-hidden size={20} />
                      ) : (
                        <IconFileText aria-hidden size={20} />
                      )}
                      <span>
                        <strong className='font-semibold'>
                          {highlight(title, results.pattern)}
                        </strong>
                        <small className='mt-0.75 block text-sm text-st-muted'>
                          {highlight(detail, results.pattern)}
                        </small>
                      </span>
                      <IconChevronRight
                        aria-hidden
                        size={17}
                        className='ml-auto max-[42em]:hidden'
                      />
                    </GuideOption>
                  </div>
                ))}
              </Combobox.Options>
              {results.rows.length ? (
                <Combobox.Footer
                  className={`${hint} flex flex-wrap items-center gap-x-6 border-t border-st-line py-3 max-[42em]:hidden`}
                  aria-hidden
                >
                  <span>
                    <Kbd>↑</Kbd> <Kbd>↓</Kbd> Move
                  </span>
                  <span>
                    <Kbd>Enter</Kbd> Open
                  </span>
                  <span>
                    <Kbd>Esc</Kbd> Close
                  </span>
                </Combobox.Footer>
              ) : (
                <Combobox.Empty role='status' className={hint}>
                  No matches. Try a shorter phrase or a topic below.
                </Combobox.Empty>
              )}
            </Combobox.Dropdown>
          )}
        </Combobox>
        {mounted ? (
          <Button
            {...browseControl}
            type='button'
            onClick={() => browseTopic('')}
          >
            {browse}
          </Button>
        ) : (
          count > 0 && (
            <details className='open:w-[45%] max-[42em]:open:w-full'>
              <Button {...browseControl} component='summary' fullWidth>
                {browse}
              </Button>
              <ul className='list-none p-0'>
                {guides.map((guide) => (
                  <li key={guide.slug}>
                    <Anchor
                      size='sm'
                      fw={600}
                      className='flex min-h-11 items-center'
                      href={`#guide-${guide.slug}`}
                      aria-describedby={`preview-${guide.slug}`}
                    >
                      {guide.title}
                    </Anchor>
                  </li>
                ))}
              </ul>
            </details>
          )
        )}
      </form>
      <div className='mt-2 flex flex-wrap justify-between gap-x-6 [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center [&_a]:gap-1.5 [&_a]:text-sm [&_a]:font-semibold'>
        <div className='flex flex-wrap gap-x-4'>
          {topics.map((name) => (
            <Anchor
              key={name}
              href={`/documents?topic=${encodeURIComponent(name)}`}
              underline={topic === name ? 'always' : 'hover'}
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
            </Anchor>
          ))}
          {(query || selected) && (
            <Anchor href='/documents'>Clear filters</Anchor>
          )}
        </div>
        <div className='flex flex-wrap gap-x-4'>
          <Anchor href='/planner' rel='noreferrer'>
            <IconCalendar aria-hidden size={16} />
            Degree planner
          </Anchor>
          <Anchor href='/costs' rel='noreferrer'>
            <IconCurrencyDollar aria-hidden size={16} />
            Tuition and costs
          </Anchor>
        </div>
      </div>
    </Paper>
  );
}
