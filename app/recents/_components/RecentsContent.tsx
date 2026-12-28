'use client';

import ReviewCard from '@/components/ReviewCard';
import type { Review, TPayloadCoursesDataStatic } from '@/lib/types';
import { Anchor, Box, Container, Group, Stack, Text } from '@mantine/core';
import { IconMessageCircle } from '@tabler/icons-react';
import Link from 'next/link';
import PageIntro from '../../_components/PageIntro';
import PageState from '../../_components/PageState';
import { ReviewPagination, ReviewSearch } from '../../_components/ReviewSearch';
import { useReviewSearch } from '../../_components/useReviewSearch';

interface RecentsContentProps {
  initialReviews: Review[];
  coursesDataStatic: TPayloadCoursesDataStatic;
  initialHasMore: boolean;
}

export default function RecentsContent({
  initialReviews,
  coursesDataStatic,
  initialHasMore,
}: RecentsContentProps) {
  const search = useReviewSearch({ initialReviews, initialHasMore });
  return (
    <Box>
      <PageIntro
        badge='Community Reviews'
        title='Recent Reviews'
        description='The latest course reviews from the Georgia Tech OMS community'
      />
      <Container size='lg' py='xl'>
        <ReviewSearch search={search} />
        <Stack gap='md'>
          {search.reviews.map((review) => (
            <Box key={review.reviewId}>
              <Group mb='xs' gap='xs'>
                <Anchor
                  component={Link}
                  href={`/course/${review.courseId}`}
                  prefetch={false}
                  fw={600}
                  size='sm'
                  c='boldBlue'
                >
                  {review.courseId}: {coursesDataStatic[review.courseId]?.name}
                </Anchor>
                <Text size='xs' c='dimmed' suppressHydrationWarning>
                  {new Date(review.created).toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                    timeZone: 'UTC',
                  })}
                </Text>
              </Group>
              <ReviewCard {...review} searchHighlight={search.term} />
            </Box>
          ))}
        </Stack>
        <ReviewPagination search={search} />
        {!search.filtered && initialReviews.length === 0 && (
          <PageState
            icon={<IconMessageCircle size={30} />}
            order={2}
            title='No recent reviews'
            description='Be the first to share your course experience!'
          />
        )}
      </Container>
    </Box>
  );
}
