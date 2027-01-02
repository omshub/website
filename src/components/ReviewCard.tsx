'use client';

import { useAuth } from '@/context/AuthContext';
import { Review, TCourseName } from '@/lib/types';
import { IconCamera, IconTrash, IconPencil } from '@tabler/icons-react';
import remarkGfm from 'remark-gfm';
import rehypeRaw from 'rehype-raw';
import {
  Box,
  Button,
  Paper,
  Badge,
  Group,
  Stack,
  Text,
  ActionIcon,
  Tooltip,
  Modal,
  Loader,
} from '@mantine/core';
import { notifySuccess, notifyError } from '@/utils/notifications';
import { useDisclosure } from '@mantine/hooks';

import { mapSemesterIdToName } from '@/utilities';
import { CSS_STAT_COLORS } from '@/lib/theme';
import { useEffect, useMemo, useRef, useState } from 'react';
import Markdown from 'react-markdown';
import dynamic from 'next/dynamic';
import HighlightedText from '@/components/HighlightedText';

const ReviewForm = dynamic(() => import('@/components/ReviewForm'), {
  ssr: false,
  loading: () => <Loader size='sm' />,
});

interface ReviewCardProps extends Review {
  courseName?: string;
  searchHighlight?: string;
}

export const getSearchExcerpt = (body: string, searchHighlight = '') => {
  if (!searchHighlight.trim() || !body) return null;

  const lowerBody = body.toLowerCase();
  const lowerSearch = searchHighlight.toLowerCase();
  const matchIndex = lowerBody.indexOf(lowerSearch);

  if (matchIndex === -1) return null;

  const contextLength = 50;
  const start = Math.max(0, matchIndex - contextLength);
  const end = Math.min(
    body.length,
    matchIndex + searchHighlight.length + contextLength,
  );

  let excerpt = body.substring(start, end);
  if (start > 0) excerpt = '...' + excerpt;
  if (end < body.length) excerpt = excerpt + '...';

  return excerpt;
};

export const getDifficultyLabel = (diff: number) => {
  if (diff <= 2) return 'Easy';
  if (diff <= 3) return 'Medium';
  return 'Hard';
};

export const getDifficultyCssColor = (diff: number) => {
  // Using CSS variables for automatic dark/light mode contrast
  if (diff <= 2) return CSS_STAT_COLORS.lime;
  if (diff <= 3) return CSS_STAT_COLORS.gold;
  return CSS_STAT_COLORS.orange;
};

export const getOverallLabel = (rating: number) => {
  if (rating >= 4) return 'Loved it';
  if (rating >= 3) return 'Liked it';
  if (rating >= 2) return 'Mixed';
  return 'Disliked';
};

export const getOverallCssColor = (rating: number) => {
  // Using CSS variables for automatic dark/light mode contrast
  if (rating >= 4) return CSS_STAT_COLORS.lime;
  if (rating >= 3) return CSS_STAT_COLORS.teal;
  if (rating >= 2) return CSS_STAT_COLORS.gold;
  return CSS_STAT_COLORS.orange;
};

export const copyReviewScreenshot = async (
  element: HTMLElement | null,
  clipboard: Pick<Clipboard, 'write'> = navigator.clipboard,
) => {
  if (!element) return 'missing-element' as const;
  try {
    const { toBlob } = await import('html-to-image');
    const blob = await toBlob(element, {
      skipFonts: true,
    });
    if (!blob) {
      notifyError({
        title: 'Screenshot Failed',
        message: 'Failed to capture review screenshot',
      });
      return 'missing-blob' as const;
    }
    const item = { [blob.type]: blob };
    const clipboardItem = new ClipboardItem(item);
    await clipboard.write([clipboardItem]);
    notifySuccess({
      title: 'Screenshot Captured!',
      message: 'Review screenshot copied to clipboard',
    });
    return 'copied' as const;
  } catch (error) {
    console.error('Failed to copy to clipboard:', error);
    notifyError({
      title: 'Screenshot Failed',
      message: 'Could not copy screenshot to clipboard',
    });
    return 'failed' as const;
  }
};

export const deleteReviewRequest = async (reviewId: string) => {
  const response = await fetch(`/api/reviews/${reviewId}`, {
    method: 'DELETE',
  });
  if (response.ok) return true;

  const error = await response.json();
  notifyError({
    title: 'Delete Failed',
    message: error.error || 'Could not delete review',
  });
  return false;
};

function ReviewStat({
  label,
  value,
  detail,
  color,
}: {
  label: string;
  value: string | number;
  detail: string;
  color?: string;
}) {
  return (
    <Box ta='center'>
      <Text size='xs' c='grayMatter' tt='uppercase' fw={500} mb={4}>
        {label}
      </Text>
      <Text size='lg' fw={700} c={color}>
        {value}
      </Text>
      <Text size='xs' c={color ?? 'grayMatter'}>
        {detail}
      </Text>
    </Box>
  );
}

const ReviewCard = ({
  reviewId,
  body,
  overall,
  difficulty,
  workload,
  semesterId,
  created,
  modified = null,
  year,
  courseId,
  reviewerId,
  isLegacy = false,
  isGTVerifiedReviewer = false,
  upvotes = 0,
  downvotes = 0,
  courseName = '',
  searchHighlight = '',
}: ReviewCardProps) => {
  const authContext = useAuth();
  const user = authContext?.user;
  const createdDate = new Date(created);
  const timestamp = `${createdDate.getUTCMonth() + 1}/${createdDate.getUTCDate()}/${createdDate.getUTCFullYear()}`;
  const clipboardRef = useRef<HTMLElement>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isFirefox, setIsFirefox] = useState<boolean>(false);
  const [
    deleteModalOpened,
    { open: openDeleteModal, close: closeDeleteModal },
  ] = useDisclosure(false);
  const [editModalOpened, { open: openEditModal, close: closeEditModal }] =
    useDisclosure(false);

  // Memoize reviewInput to prevent infinite re-renders in ReviewForm
  const reviewInputMemo = useMemo(
    () => ({
      reviewId,
      body,
      overall,
      difficulty,
      workload,
      semesterId,
      created,
      modified,
      year,
      courseId,
      reviewerId,
      isLegacy,
      isGTVerifiedReviewer,
      upvotes,
      downvotes,
    }),
    [
      reviewId,
      body,
      overall,
      difficulty,
      workload,
      semesterId,
      created,
      modified,
      year,
      courseId,
      reviewerId,
      isLegacy,
      isGTVerifiedReviewer,
      upvotes,
      downvotes,
    ],
  );

  useEffect(() => {
    setIsFirefox(Boolean(navigator.userAgent.match(`Firefox`)));
  }, []);

  // Extract a snippet around the search match
  const searchExcerpt = useMemo(() => {
    return getSearchExcerpt(body, searchHighlight);
  }, [body, searchHighlight]);

  const handleCopyToClipboard = async () => {
    await copyReviewScreenshot(clipboardRef.current);
  };

  const handleDeleteReview = async () => {
    setIsSubmitting(true);
    if (user && user.id && reviewId) {
      try {
        if (await deleteReviewRequest(reviewId)) {
          closeDeleteModal();
          window.location.reload();
        }
      } catch (error) {
        console.error('Error deleting review:', error);
        notifyError({
          title: 'Delete Failed',
          message: 'Could not delete review',
        });
      }
    }
    setIsSubmitting(false);
  };

  const semesterLabel = `${mapSemesterIdToName[semesterId]?.toUpperCase() || semesterId.toUpperCase()} ${year}`;

  return (
    <article
      ref={clipboardRef}
      data-review-card
      aria-label={`${courseId}, ${semesterLabel} review posted ${timestamp}`}
    >
      <Paper p='lg' radius='lg' withBorder>
        <Stack
          gap='md'
          className='[--review-header-offset:calc(var(--site-header-height)+1px)] [&_:is(a,button,input,[tabindex],[id])]:scroll-mt-[calc(var(--review-header-offset)+6rem)] [&_:is(a,button,input,[tabindex],[id])]:scroll-mb-20'
        >
          <Group
            justify='space-between'
            gap='xs'
            className='top-(--review-header-offset) border-0 border-b border-solid border-(--mantine-color-default-border) bg-(--mantine-color-body) py-(--mantine-spacing-xs)
              [@media_screen_and_(min-width:48em)_and_(min-height:36em)]:sticky
              [@media_screen_and_(min-width:48em)_and_(min-height:36em)]:z-1'
          >
            <Group gap='xs' wrap='wrap'>
              <Text component='span' size='sm' fw={700}>
                {courseId}
              </Text>
              <Badge
                variant='filled'
                size='md'
                radius='sm'
                className='bg-(--mantine-color-navy-5) text-white'
              >
                {semesterLabel}
              </Badge>
            </Group>
            <Group gap='xs' wrap='nowrap'>
              <Text size='xs' c='grayMatter'>
                {timestamp}
              </Text>
              {!isFirefox && (
                <Tooltip label='Screenshot Review'>
                  <ActionIcon
                    variant='subtle'
                    color='gray'
                    size='sm'
                    className='enabled:text-(--mantine-color-gray-7) enabled:outline-current dark:enabled:text-(--mantine-color-gray-4)'
                    onClick={handleCopyToClipboard}
                    aria-label='Screenshot Review'
                  >
                    <IconCamera size={16} />
                  </ActionIcon>
                </Tooltip>
              )}
              {!isLegacy && reviewerId === user?.id && (
                <>
                  <Tooltip label='Edit Review'>
                    <ActionIcon
                      variant='subtle'
                      color='blue'
                      size='sm'
                      className='enabled:text-(--mantine-color-blue-9) enabled:outline-current dark:enabled:text-(--mantine-color-blue-3)'
                      onClick={openEditModal}
                      aria-label='Edit Review'
                    >
                      <IconPencil size={16} />
                    </ActionIcon>
                  </Tooltip>
                  <Tooltip label='Delete Review'>
                    <ActionIcon
                      variant='subtle'
                      color='red'
                      size='sm'
                      className='enabled:text-(--stat-color-red) enabled:outline-current'
                      onClick={openDeleteModal}
                      aria-label='Delete Review'
                    >
                      <IconTrash size={16} />
                    </ActionIcon>
                  </Tooltip>
                </>
              )}
            </Group>
          </Group>

          {/* Course Name */}
          {courseName && (
            <Text fw={600} size='md'>
              {courseName}
            </Text>
          )}

          <Box className='grid grid-cols-3 gap-3 rounded-(--mantine-radius-md) bg-(--mantine-color-default-hover) p-3 [&>:nth-child(2)]:border-0 [&>:nth-child(2)]:border-x [&>:nth-child(2)]:border-solid [&>:nth-child(2)]:border-(--mantine-color-default-border)'>
            <ReviewStat label='Workload' value={workload} detail='hrs/week' />
            <ReviewStat
              label='Difficulty'
              value={`${difficulty}/5`}
              detail={getDifficultyLabel(difficulty)}
              color={getDifficultyCssColor(difficulty)}
            />
            <ReviewStat
              label='Overall'
              value={`${overall}/5`}
              detail={getOverallLabel(overall)}
              color={getOverallCssColor(overall)}
            />
          </Box>

          {/* Search Match Highlight */}
          {searchExcerpt && (
            <Box
              p='sm'
              className='rounded-(--mantine-radius-sm) border-0 border-l-3 border-solid border-(--mantine-color-yellow-6) bg-(--mantine-color-yellow-light)'
            >
              <Text size='xs' fw={600} c='dimmed' mb={4}>
                Match found:
              </Text>
              <Text size='sm' className='wrap-anywhere'>
                <HighlightedText
                  text={searchExcerpt}
                  highlight={searchHighlight}
                />
              </Text>
            </Box>
          )}

          {/* Review Body */}
          <Box
            className='leading-[1.65] wrap-anywhere [&_pre]:whitespace-pre-wrap [&_img]:h-auto [&_img]:max-w-full
              [&_a]:text-[#0550ae] [&_a]:underline [&_a:visited:not(:hover)]:text-[#5e3894] [&_a:hover]:text-[#0969da]
              dark:[&_a]:text-[#58a6ff] dark:[&_a:visited:not(:hover)]:text-[#a371f7] dark:[&_a:hover]:text-[#79c0ff]'
          >
            <Markdown
              remarkPlugins={[[remarkGfm, { singleTilde: false }]]}
              rehypePlugins={[rehypeRaw]}
            >
              {body}
            </Markdown>
          </Box>
        </Stack>
      </Paper>

      {/* Delete Confirmation Modal */}
      <Modal
        opened={deleteModalOpened}
        onClose={closeDeleteModal}
        title={`Delete ${mapSemesterIdToName[semesterId]} ${year} review?`}
        centered
      >
        <Stack>
          <Text size='sm'>
            Your {mapSemesterIdToName[semesterId]} {year} review for{' '}
            {courseName || courseId} will be permanently deleted. This action
            cannot be undone.
          </Text>
          <Group justify='flex-end' mt='md'>
            {isSubmitting ? (
              <Loader size='sm' />
            ) : (
              <>
                <Button
                  variant='default'
                  onClick={closeDeleteModal}
                  disabled={isSubmitting}
                >
                  Cancel
                </Button>
                <Button
                  color='red'
                  onClick={handleDeleteReview}
                  disabled={isSubmitting}
                >
                  Delete
                </Button>
              </>
            )}
          </Group>
        </Stack>
      </Modal>

      {/* Edit Review Modal */}
      <Modal
        opened={editModalOpened}
        onClose={closeEditModal}
        title={`Edit ${mapSemesterIdToName[semesterId]} ${year} Review`}
        centered
        size='lg'
      >
        {editModalOpened && (
          <ReviewForm
            courseId={courseId}
            courseName={courseName as TCourseName}
            reviewInput={reviewInputMemo}
            handleReviewModalClose={closeEditModal}
          />
        )}
      </Modal>
    </article>
  );
};

export default ReviewCard;
