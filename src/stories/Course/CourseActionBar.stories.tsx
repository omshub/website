import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { expect, waitFor } from 'storybook/test';
import { Box, Container, Modal, Stack } from '@mantine/core';
import { CourseActions } from '@/components/CourseActionBar';
import ReviewCard from '@/components/ReviewCard';
import ReviewForm from '@/components/ReviewForm';
import type { TCourseId, TCourseName } from '@/lib/types';
import { review } from '../../../.storybook/review';
import { student } from '../../../.storybook/student';

type Course = {
  courseId: TCourseId;
  courseName: TCourseName;
  isLoggedIn: boolean;
  reviewCount: number;
};

function CourseReviews({
  courseId,
  courseName,
  isLoggedIn,
  reviewCount,
}: Course) {
  const [editing, setEditing] = useState(false);
  const close = () => setEditing(false);
  return (
    <Box pt='md'>
      <CourseActions
        courseId={courseId}
        courseName={courseName}
        isLoggedIn={isLoggedIn}
        reviewCount={reviewCount}
        onAddReview={() => setEditing(true)}
      />
      <Container size='lg'>
        <Stack>
          {Array.from({ length: reviewCount }, (_, index) => (
            <ReviewCard
              key={index}
              {...review}
              courseId={courseId}
              reviewId={`review-${index}`}
              reviewerId={`student-${index}`}
              year={2024 - index}
              body={
                index === 0
                  ? review.body
                  : 'I found it helpful to review the readings before each lab.'
              }
            />
          ))}
        </Stack>
      </Container>
      <Modal
        opened={editing}
        onClose={close}
        title={`Add Review for ${courseId}`}
        size='lg'
        centered
      >
        {editing && (
          <ReviewForm
            courseId={courseId}
            courseName={courseName}
            reviewInput={null}
            handleReviewModalClose={close}
          />
        )}
      </Modal>
    </Box>
  );
}

const meta = {
  title: 'Course/CourseActionBar',
  component: CourseActions,
  parameters: { layout: 'fullscreen' },
  args: {
    courseId: 'CS-7637',
    courseName: 'Knowledge-Based Artificial Intelligence: Cognitive Systems',
    isLoggedIn: false,
    reviewCount: 0,
  },
  argTypes: { reviewCount: { control: { type: 'number', min: 0, max: 3 } } },
  beforeEach({ parameters, args }) {
    if (parameters.bookmarked)
      localStorage.setItem('omshub-bookmarks', JSON.stringify([args.courseId]));
  },
  render: (args) => <CourseReviews {...args} />,
  play: async ({ canvas, args, parameters }) => {
    const bookmark = parameters.bookmarked
      ? 'Remove Bookmark'
      : 'Bookmark Course';
    await waitFor(() =>
      expect(canvas.getByRole('button', { name: bookmark })).toBeVisible(),
    );
    await expect(
      canvas.getByText(args.courseName, { selector: 'p' }),
    ).toBeVisible();
    for (const name of ['Copy Course Info', 'Back to Top']) {
      await expect(canvas.getByRole('button', { name })).toBeVisible();
    }
    const add = canvas.queryByRole('button', { name: 'Add Review' });
    const random = canvas.queryByRole('button', { name: 'Random Review' });
    if (args.isLoggedIn) await expect(add).toBeVisible();
    else await expect(add).toBeNull();
    if (args.reviewCount > 1) await expect(random).toBeVisible();
    else await expect(random).toBeNull();
  },
} satisfies Meta<Course>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const LoggedIn: Story = {
  args: { isLoggedIn: true },
  parameters: { student },
};
export const WithManyReviews: Story = {
  args: {
    courseId: 'CS-6750',
    courseName: 'Human-Computer Interaction',
    reviewCount: 3,
  },
};
export const Bookmarked: Story = {
  args: { courseId: 'CS-7641', courseName: 'Machine Learning', reviewCount: 2 },
  parameters: { bookmarked: true },
};
export const FullFeatured: Story = {
  args: {
    courseId: 'CS-6515',
    courseName: 'Introduction to Graduate Algorithms',
    isLoggedIn: true,
    reviewCount: 3,
  },
  parameters: { student, bookmarked: true },
};
export const LongCourseName: Story = {
  args: {
    courseId: 'ISYE-6740',
    courseName:
      'Computational Data Analysis: Learning, Mining, and Computation',
    isLoggedIn: true,
    reviewCount: 2,
  },
  parameters: { student },
};
export const MobileView: Story = {
  args: { isLoggedIn: true, reviewCount: 2 },
  parameters: { student },
  globals: { viewport: { value: 'mobile1' } },
};
