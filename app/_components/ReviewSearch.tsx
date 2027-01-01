import { type ReactNode, useRef } from 'react';
import {
  ActionIcon,
  Button,
  Center,
  Group,
  Paper,
  Text,
  TextInput,
} from '@mantine/core';
import { IconSearch, IconX } from '@tabler/icons-react';
import type { ReviewSearchState as Search } from './useReviewSearch';

function feedback(
  { status, query, filtered, reviews, hasMore }: Search,
  hasFilters: boolean,
) {
  if (status === 'searching') return 'Searching reviews…';
  if (status === 'loadingMore') return 'Loading more reviews…';
  if (status === 'searchFailed')
    return 'Could not load reviews. Change or clear your search and try again.';
  if (status === 'loadMoreFailed')
    return 'Could not load more reviews. Try again.';
  if (filtered && !reviews.length)
    return hasFilters
      ? 'No reviews match. Try another keyword or clear your filters.'
      : 'No reviews match. Try another keyword or clear your search.';
  if (query.trim().length === 1)
    return 'Enter at least 2 characters to search.';
  if (!filtered) return '';
  return `${reviews.length} matching review${reviews.length === 1 ? '' : 's'}${hasMore ? ' shown' : ''}`;
}

export function ReviewSearch({
  search,
  children,
  onReset,
}: {
  search: Search;
  children?: ReactNode;
  onReset?: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  function clearSearch() {
    search.setQuery('');
    input.current?.focus();
  }
  const message = feedback(search, Boolean(children));
  return (
    <Paper
      p='md'
      radius='lg'
      withBorder
      mb='xl'
      className='[&_button_svg]:text-(--mantine-color-text) [&_:is(input,button):focus-visible]:outline-2 [&_:is(input,button):focus-visible]:outline-solid [&_:is(input,button):focus-visible]:outline-offset-2 [&_:is(input,button):focus-visible]:outline-(--mantine-color-text)'
    >
      <TextInput
        ref={input}
        label='Search reviews'
        size='md'
        placeholder='Search by keyword…'
        maxLength={100}
        autoComplete='off'
        leftSection={<IconSearch size={16} aria-hidden />}
        rightSection={
          search.query && (
            <ActionIcon
              size='lg'
              color='gray'
              variant='subtle'
              onClick={clearSearch}
              aria-label='Clear search'
            >
              <IconX size={16} aria-hidden />
            </ActionIcon>
          )
        }
        value={search.query}
        onChange={(event) => search.setQuery(event.currentTarget.value)}
      />
      {children && (
        <Group gap='md' mt='md'>
          {children}
          {(search.filtered || search.query) && (
            <Button
              variant='default'
              onClick={() => {
                onReset?.();
                clearSearch();
              }}
              leftSection={<IconX size={14} aria-hidden />}
            >
              Clear filters
            </Button>
          )}
        </Group>
      )}
      <Text role='status' aria-atomic='true' size='sm' mt={message ? 'sm' : 0}>
        {message}
      </Text>
    </Paper>
  );
}

export function ReviewPagination({ search }: { search: Search }) {
  if (!search.reviews.length) return null;
  return (
    <Center py='xl'>
      {search.hasMore ? (
        <Button
          variant='default'
          onClick={search.loadMore}
          loading={search.status === 'loadingMore'}
        >
          Load more reviews
        </Button>
      ) : (
        <Text size='sm' c='dimmed'>
          You’ve reached the end
        </Text>
      )}
    </Center>
  );
}
