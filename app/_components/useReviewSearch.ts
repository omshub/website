import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { useDebouncedValue } from '@mantine/hooks';
import { mapSupabaseReviewsToArray } from '@/lib/supabase/mappers';
import type { Review, TPayloadReviews } from '@/lib/types';

interface ReviewPage {
  reviews: Review[];
  hasMore: boolean;
}

type RequestState =
  'idle' | 'searching' | 'loadingMore' | 'searchFailed' | 'loadMoreFailed';

interface ReviewSearchOptions {
  initialReviews: Review[];
  initialHasMore: boolean;
  course?: { courseId: string; year: string; semester: string };
}

async function fetchPage(
  url: string,
  offset: number,
  signal: AbortSignal,
): Promise<ReviewPage> {
  const response = await fetch(`${url}&offset=${offset}`, { signal });
  if (!response.ok) throw new Error('Could not load reviews');
  const data: {
    reviews: TPayloadReviews | Parameters<typeof mapSupabaseReviewsToArray>[0];
    pagination: { hasMore: boolean };
  } = await response.json();
  return {
    reviews: Array.isArray(data.reviews)
      ? mapSupabaseReviewsToArray(data.reviews)
      : Object.values(data.reviews),
    hasMore: data.pagination.hasMore,
  };
}

export interface ReviewSearchState extends ReviewPage {
  query: string;
  setQuery: (value: string) => void;
  term: string;
  filtered: boolean;
  status: RequestState;
  loadMore: () => void;
  unfilteredReviews: Review[];
}

export function useReviewSearch({
  initialReviews,
  initialHasMore,
  course,
}: ReviewSearchOptions): ReviewSearchState {
  const [query, setQuery] = useState('');
  const term = query.trim().length >= 2 ? query.trim() : '';
  const [debounced] = useDebouncedValue(term, 300);
  const waiting = term !== '' && term !== debounced;
  const [all, setAll] = useState({
    reviews: initialReviews,
    hasMore: initialHasMore,
  });
  useEffect(() => {
    setAll({ reviews: initialReviews, hasMore: initialHasMore });
  }, [initialReviews, initialHasMore]);
  const [matches, setMatches] = useState<ReviewPage>({
    reviews: [],
    hasMore: false,
  });
  const [state, setState] = useState<RequestState>('idle');
  const request = useRef<AbortController | null>(null);
  const pinFooter = useRef(false);

  const params = new URLSearchParams({ limit: '20' });
  if (course) {
    params.set('courseId', course.courseId);
    params.set('paginated', 'true');
    if (course.year !== 'all') params.set('year', course.year);
    if (course.semester !== 'all') params.set('semester', course.semester);
  }
  if (term) params.set('search', term);
  const filtered = Boolean(
    term || params.has('year') || params.has('semester'),
  );
  const url = `${course ? '/api/reviews' : '/api/reviews/recent'}?${params}`;
  const page = filtered ? matches : all;

  const load = useCallback(
    async (offset: number) => {
      const controller = new AbortController();
      request.current = controller;
      setState(offset ? 'loadingMore' : 'searching');
      try {
        const next = await fetchPage(url, offset, controller.signal);
        if (controller.signal.aborted) return;
        const update = filtered ? setMatches : setAll;
        update((previous) =>
          offset
            ? {
                reviews: [...previous.reviews, ...next.reviews],
                hasMore: next.hasMore,
              }
            : next,
        );
        setState('idle');
      } catch {
        if (controller.signal.aborted) return;
        pinFooter.current = false;
        setState(offset ? 'loadMoreFailed' : 'searchFailed');
      }
    },
    [filtered, url],
  );

  useEffect(() => {
    if (filtered && !waiting) void load(0);
    else setState('idle');
    return () => {
      request.current?.abort();
      pinFooter.current = false;
    };
  }, [filtered, waiting, load]);

  useLayoutEffect(() => {
    if (!pinFooter.current) return;
    pinFooter.current = false;
    document
      .querySelector('footer')
      ?.scrollIntoView({ block: 'end', behavior: 'auto' });
  }, [page]);

  function loadMore() {
    const footer = document.querySelector('footer');
    pinFooter.current =
      !!footer && footer.getBoundingClientRect().top < window.innerHeight;
    void load(page.reviews.length);
  }

  const status = waiting ? 'searching' : state;
  const showResults = status !== 'searching' && status !== 'searchFailed';
  return {
    query,
    setQuery,
    term,
    filtered,
    status,
    loadMore,
    reviews: showResults ? page.reviews : [],
    hasMore: showResults && page.hasMore,
    unfilteredReviews: all.reviews,
  };
}
