'use client';

import ReviewCard from '@/components/ReviewCard';
import { useAuth } from '@/context/AuthContext';
import { DESC, reviewFields } from '@/lib/constants';
import { Review, TUserReviews } from '@/lib/types';
import { mapPayloadToArray } from '@/utilities';
import { useEffect, useState } from 'react';
import { Container, Stack, Center, Loader, Box } from '@mantine/core';
import { IconPencil } from '@tabler/icons-react';
import { GT_COLORS } from '@/lib/theme';
import PageIntro from '../../_components/PageIntro';
import PageState from '../../_components/PageState';

// API function to interact with Supabase via API routes
async function getUserReviewsFromApi(): Promise<TUserReviews> {
  const response = await fetch('/api/user/reviews');
  if (!response.ok) {
    throw new Error('Failed to fetch user reviews');
  }
  return response.json();
}

export default function UserReviewsPage() {
  const [loading, setLoading] = useState<boolean>(true);
  const authContext = useAuth();
  const [userReviews, setUserReviews] = useState<TUserReviews>({});
  const user = authContext?.user;
  const userId = user?.id;

  useEffect(() => {
    async function fetchUserData() {
      if (userId) {
        try {
          const reviews = await getUserReviewsFromApi();
          setUserReviews(reviews);
        } catch (error) {
          console.error('Error fetching user data:', error);
          setUserReviews({});
        }
        setLoading(false);
      } else {
        setUserReviews({});
        setLoading(false);
      }
    }
    fetchUserData();
  }, [userId]);

  const reviewCount = Object.keys(userReviews)?.length || 0;

  return (
    <Box>
      <PageIntro
        badge='Your Contributions'
        title='My Reviews'
        description={
          user
            ? 'Manage and view all the reviews you’ve contributed to the community'
            : 'Sign in to view and manage your course reviews'
        }
      />

      <Container size='lg' py='xl'>
        {loading ? (
          <Center h={200}>
            <Loader
              color={GT_COLORS.techGold}
              role='status'
              aria-label='Loading reviews'
            />
          </Center>
        ) : (
          <>
            {reviewCount > 0 ? (
              <Stack gap='lg'>
                {mapPayloadToArray(userReviews, reviewFields.CREATED, DESC).map(
                  (value: Review) => (
                    <ReviewCard key={value.reviewId} {...value} />
                  ),
                )}
              </Stack>
            ) : (
              <PageState
                icon={<IconPencil size={30} />}
                order={2}
                title='No reviews yet'
                description={
                  user
                    ? 'You haven’t written any reviews yet. Share your course experiences to help other students!'
                    : 'Sign in to start writing reviews and help the OMS community.'
                }
              />
            )}
          </>
        )}
      </Container>
    </Box>
  );
}
