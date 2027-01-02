import type { Meta, StoryObj } from '@storybook/react';
import { Container, Stack } from '@mantine/core';
import { expect, fireEvent } from 'storybook/test';
import ReviewCard from '@/components/ReviewCard';
import { review } from '../../../.storybook/review';
import {
  ReviewPagination,
  ReviewSearch,
} from '../../../app/_components/ReviewSearch';
import { useReviewSearch } from '../../../app/_components/useReviewSearch';

const initialReviews = [review];
const older = {
  ...review,
  reviewId: 'CS-7637-2023-3-1702728000000',
  year: 2023,
  created: Date.UTC(2023, 11, 16, 12),
  body: 'The final exam rewards careful notes on the lectures.',
};

function RecentReviews() {
  const search = useReviewSearch({ initialReviews, initialHasMore: true });
  return (
    <Container size='md'>
      <ReviewSearch search={search} />
      <Stack>
        {search.reviews.map((item) => (
          <ReviewCard
            key={item.reviewId}
            {...item}
            searchHighlight={search.term}
          />
        ))}
      </Stack>
      <ReviewPagination search={search} />
    </Container>
  );
}

const meta = {
  title: 'Reviews/ReviewSearch',
  component: RecentReviews,
  beforeEach({ parameters }) {
    const fetch = window.fetch;
    window.fetch = async (input, init) => {
      const url = new URL(
        input instanceof Request ? input.url : input,
        location.href,
      );
      if (
        url.origin !== location.origin ||
        url.pathname !== '/api/reviews/recent'
      )
        return fetch(input, init);
      if (parameters.offline) return new Response(null, { status: 503 });
      const query = url.searchParams.get('search')?.toLowerCase() ?? '';
      const matches = [review, older]
        .filter(({ body }) => body.toLowerCase().includes(query))
        .slice(Number(url.searchParams.get('offset')));
      return Response.json({
        reviews: Object.fromEntries(
          matches.map((item) => [item.reviewId, item]),
        ),
        pagination: { hasMore: false },
      });
    };
    return () => {
      window.fetch = fetch;
    };
  },
} satisfies Meta<typeof RecentReviews>;

export default meta;
type Story = StoryObj<typeof meta>;

export const MatchingKeyword: Story = {
  play: async ({ canvas }) => {
    await fireEvent.change(canvas.getByLabelText('Search reviews'), {
      target: { value: 'exam' },
    });
    await expect(await canvas.findByText('1 matching review')).toBeVisible();
    await expect(canvas.getByText('exam', { selector: 'mark' })).toBeVisible();
  },
};

export const ClearNoMatches: Story = {
  globals: { viewport: { value: 'mobile1' } },
  play: async ({ canvas, userEvent }) => {
    const field = canvas.getByLabelText('Search reviews');
    await fireEvent.change(field, { target: { value: 'unmatched' } });
    await expect(await canvas.findByText(/No reviews match/)).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Clear search' }));
    await expect(field).toHaveFocus();
    await expect(field).toHaveValue('');
    await expect(canvas.getByText(/weekly readings/)).toBeVisible();
  },
};

export const LoadMore: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole('button', { name: 'Load more reviews' }),
    );
    await expect(await canvas.findByText(/final exam/)).toBeVisible();
    await expect(canvas.getByText(/weekly readings/)).toBeVisible();
    await expect(canvas.getByText(/reached the end/)).toBeVisible();
  },
};

export const LoadMoreFailed: Story = {
  parameters: { offline: true },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole('button', { name: 'Load more reviews' }),
    );
    await expect(
      await canvas.findByText(/Could not load more reviews/),
    ).toBeVisible();
    await expect(canvas.getByText(/weekly readings/)).toBeVisible();
  },
};
