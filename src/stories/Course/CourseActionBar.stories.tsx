import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { expect, waitFor } from 'storybook/test';
import { Container, Modal, Stack, Title } from '@mantine/core';
import CourseActionBar from '@/components/CourseActionBar';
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
    <Container size='lg' pt={340} pb={100} mih='calc(100vh + 360px)'>
      <Stack>
        <Title order={1}>{courseName}</Title>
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
      <CourseActionBar
        courseId={courseId}
        courseName={courseName}
        isLoggedIn={isLoggedIn}
        reviewCount={reviewCount}
        onAddReview={() => setEditing(true)}
      />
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
    </Container>
  );
}

const meta = {
  title: 'Course/CourseActionBar',
  component: CourseActionBar,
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
    return () => window.scrollTo(0, 0);
  },
  render: (args) => <CourseReviews {...args} />,
  play: async ({ canvas, args }) => {
    window.scrollTo(0, 340);
    // The slide-in spans several frames, throttled to 1 fps in background previews.
    await waitFor(
      () =>
        expect(
          canvas.getByText(args.courseName, { selector: 'p' }),
        ).toBeVisible(),
      { timeout: 6000 },
    );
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
  args: { isLoggedIn: true, reviewCount: 2 },
  parameters: { student },
};
export const MobileView: Story = {
  args: { isLoggedIn: true, reviewCount: 2 },
  parameters: { student },
  globals: { viewport: { value: 'mobile1' } },
};
