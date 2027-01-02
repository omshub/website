'use client';

import {
  Group,
  Button,
  ActionIcon,
  type ActionIconProps,
  Tooltip,
  Paper,
  Text,
  Transition,
  Box,
  Divider,
  Badge,
  Menu,
  CopyButton,
} from '@mantine/core';
import { useWindowScroll, useLocalStorage } from '@mantine/hooks';
import {
  notifyBookmarkAdded,
  notifyBookmarkRemoved,
  notifyNoReviews,
} from '@/utils/notifications';
import {
  IconMessagePlus,
  IconLink,
  IconArrowUp,
  IconCheck,
  IconBookmark,
  IconBookmarkFilled,
  IconCopy,
  IconHash,
  IconArrowsShuffle,
  IconClipboard,
} from '@tabler/icons-react';
import { GT_COLORS } from '@/lib/theme';

interface CourseActionBarProps {
  courseId: string;
  courseName: string;
  onAddReview?: () => void;
  isLoggedIn?: boolean;
  reviewCount?: number;
}

export const getCourseInfoText = (
  courseId: string,
  courseName: string,
  href: string,
) => {
  return `${courseId}: ${courseName}\n${href}`;
};

export const getCourseMarkdown = (
  courseId: string,
  courseName: string,
  href: string,
) => {
  return `**${courseId}**: ${courseName}\n[View Reviews](${href})`;
};

export const toggleBookmarkedCourses = (
  bookmarkedCourses: string[],
  courseId: string,
) => {
  const isBookmarked = bookmarkedCourses.includes(courseId);
  return isBookmarked
    ? bookmarkedCourses.filter((id) => id !== courseId)
    : [...bookmarkedCourses, courseId];
};

// Pulse the outline, not the review text. Tailwind's pulse reaches 50% opacity.
const reviewHighlight = [
  'highlight-review',
  'relative',
  'after:pointer-events-none',
  'after:absolute',
  'after:inset-0',
  'after:outline-4',
  'after:outline-solid',
  'after:outline-(--mantine-color-techGold-5)/80',
  'after:opacity-0',
  'motion-safe:after:animate-pulse',
  'motion-safe:after:[animation-duration:500ms]',
  'motion-safe:after:[animation-iteration-count:2]',
  'motion-reduce:after:opacity-50',
];

const actionIconProps = {
  variant: 'subtle',
  size: 'lg',
  radius: 'xl',
  className:
    'text-white/70 hover:bg-white/10 hover:text-white aria-pressed:text-(color:--mantine-color-buzzGold-5)',
} satisfies ActionIconProps;

export const scrollToRandomReview = (
  reviews: NodeListOf<Element>,
  random = Math.random(),
) => {
  if (reviews.length === 0) {
    return false;
  }
  const review = reviews[Math.floor(random * reviews.length)];
  review.scrollIntoView({ behavior: 'smooth', block: 'center' });
  review.classList.add(...reviewHighlight);
  setTimeout(() => review.classList.remove(...reviewHighlight), 2000);
  return true;
};

export default function CourseActionBar(props: CourseActionBarProps) {
  const [scroll] = useWindowScroll();

  return (
    <Transition mounted={scroll.y > 300} transition='slide-up' duration={300}>
      {(styles) => (
        <Box
          className='pointer-events-none fixed inset-x-0 bottom-0 z-100'
          style={styles}
        >
          <CourseActions {...props} />
        </Box>
      )}
    </Transition>
  );
}

export function CourseActions({
  courseId,
  courseName,
  onAddReview,
  isLoggedIn = false,
  reviewCount = 0,
}: CourseActionBarProps) {
  const [bookmarkedCourses, setBookmarkedCourses] = useLocalStorage<string[]>({
    key: 'omshub-bookmarks',
    defaultValue: [],
  });

  const isBookmarked = bookmarkedCourses.includes(courseId);
  const bookmarkLabel = isBookmarked ? 'Remove Bookmark' : 'Bookmark Course';

  const handleScrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRandomReview = () => {
    const reviews = document.querySelectorAll('[data-review-card]');
    if (!scrollToRandomReview(reviews)) {
      notifyNoReviews();
    }
  };

  const handleToggleBookmark = () => {
    setBookmarkedCourses(toggleBookmarkedCourses(bookmarkedCourses, courseId));
    if (isBookmarked) {
      notifyBookmarkRemoved(courseId);
    } else {
      notifyBookmarkAdded(courseId);
    }
  };

  return (
    <Box
      mx='auto'
      maw={900}
      px={{ base: 8, xs: 'md' }}
      pb='md'
      className='pointer-events-auto'
    >
      <Paper
        shadow='xl'
        radius='xl'
        p='xs'
        className='border border-solid border-(--mantine-color-techGold-5)/19 bg-(--mantine-color-navy-5)'
      >
        <Group justify='space-between' gap='xs'>
          {/* Course Info */}
          <Group gap='xs' className='min-w-0 flex-[1_1_10rem]' wrap='nowrap'>
            <Badge
              variant='gradient'
              c={GT_COLORS.navy}
              gradient={{
                from: GT_COLORS.techGold,
                to: GT_COLORS.buzzGold,
              }}
              size='sm'
              className='shrink-0'
            >
              {courseId}
            </Badge>
            <Text size='sm' c='white' fw={500} truncate className='opacity-90'>
              {courseName}
            </Text>
          </Group>

          {/* Actions */}
          <Group gap={4} justify='center' mx='auto'>
            {/* Bookmark */}
            <Tooltip label={bookmarkLabel} position='top'>
              <ActionIcon
                {...actionIconProps}
                aria-label={bookmarkLabel}
                aria-pressed={isBookmarked}
                onClick={handleToggleBookmark}
              >
                {isBookmarked ? (
                  <IconBookmarkFilled size={18} />
                ) : (
                  <IconBookmark size={18} />
                )}
              </ActionIcon>
            </Tooltip>

            {/* Copy Menu */}
            <Menu shadow='md' width={200} position='top' withArrow>
              <Menu.Target>
                <Tooltip label='Copy Course Info' position='top'>
                  <ActionIcon
                    {...actionIconProps}
                    aria-label='Copy Course Info'
                  >
                    <IconCopy size={18} />
                  </ActionIcon>
                </Tooltip>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Label>Copy to Clipboard</Menu.Label>
                <CopyButton value={window?.location?.href || ''}>
                  {({ copied, copy }) => (
                    <Menu.Item
                      leftSection={
                        copied ? (
                          <IconCheck size={14} color={GT_COLORS.canopyLime} />
                        ) : (
                          <IconLink size={14} />
                        )
                      }
                      onClick={copy}
                    >
                      {copied ? 'Link Copied!' : 'Course Link'}
                    </Menu.Item>
                  )}
                </CopyButton>
                <CopyButton
                  value={getCourseInfoText(
                    courseId,
                    courseName,
                    window.location.href,
                  )}
                >
                  {({ copied, copy }) => (
                    <Menu.Item
                      leftSection={
                        copied ? (
                          <IconCheck size={14} color={GT_COLORS.canopyLime} />
                        ) : (
                          <IconClipboard size={14} />
                        )
                      }
                      onClick={copy}
                    >
                      {copied ? 'Copied!' : 'Course Name + Link'}
                    </Menu.Item>
                  )}
                </CopyButton>
                <CopyButton
                  value={getCourseMarkdown(
                    courseId,
                    courseName,
                    window.location.href,
                  )}
                >
                  {({ copied, copy }) => (
                    <Menu.Item
                      leftSection={
                        copied ? (
                          <IconCheck size={14} color={GT_COLORS.canopyLime} />
                        ) : (
                          <IconHash size={14} />
                        )
                      }
                      onClick={copy}
                    >
                      {copied ? 'Copied!' : 'Markdown Format'}
                    </Menu.Item>
                  )}
                </CopyButton>
              </Menu.Dropdown>
            </Menu>

            {/* Random Review */}
            {reviewCount > 1 && (
              <Tooltip label='Random Review' position='top'>
                <ActionIcon
                  {...actionIconProps}
                  aria-label='Random Review'
                  onClick={handleRandomReview}
                >
                  <IconArrowsShuffle size={18} />
                </ActionIcon>
              </Tooltip>
            )}

            <Divider
              visibleFrom='xs'
              orientation='vertical'
              color='rgba(255,255,255,0.2)'
            />

            {/* Scroll to Top */}
            <Tooltip label='Back to Top' position='top'>
              <ActionIcon
                {...actionIconProps}
                aria-label='Back to Top'
                onClick={handleScrollToTop}
              >
                <IconArrowUp size={18} />
              </ActionIcon>
            </Tooltip>

            {/* Add Review Button */}
            {isLoggedIn && onAddReview && (
              <Button
                leftSection={<IconMessagePlus size={16} />}
                px={{ base: 'xs', xs: 18 }}
                size='sm'
                radius='xl'
                onClick={onAddReview}
                className='bg-(--mantine-color-techGold-5) text-(color:--mantine-color-navy-5) hover:bg-(--mantine-color-buzzGold-5)'
              >
                Add Review
              </Button>
            )}
          </Group>
        </Group>
      </Paper>
    </Box>
  );
}
