import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { expect, fireEvent, waitFor, within } from 'storybook/test';
import { Box, Button } from '@mantine/core';
import ReviewForm from '@/components/ReviewForm';
import { review } from '../../../.storybook/review';
import { student } from '../../../.storybook/student';

const meta = {
  title: 'Forms/ReviewForm',
  component: ReviewForm,
  parameters: { student },
  args: {
    courseId: 'CS-7637',
    courseName: 'Knowledge-Based Artificial Intelligence: Cognitive Systems',
    reviewInput: null,
  },
  render: function Form({ courseId, courseName, reviewInput }) {
    const [open, setOpen] = useState(true);
    return (
      <Box maw={800} mx='auto'>
        {open ? (
          <ReviewForm
            courseId={courseId}
            courseName={courseName}
            reviewInput={reviewInput}
            handleReviewModalClose={() => setOpen(false)}
          />
        ) : (
          <Button onClick={() => setOpen(true)}>Reopen review</Button>
        )}
      </Box>
    );
  },
} satisfies Meta<typeof ReviewForm>;

export default meta;
type Story = StoryObj<typeof ReviewForm>;

export const Default: Story = {};
export const EditMode: Story = { args: { reviewInput: review } };
export const Submitting: Story = {
  args: {
    courseId: 'CS-6750',
    courseName: 'Human-Computer Interaction',
    reviewInput: {
      ...review,
      courseId: 'CS-6750',
      semesterId: 'sp',
      workload: 10,
      difficulty: 2,
      overall: 5,
    },
  },
  parameters: { pending: 'review' },
  play: async ({ canvas, userEvent }) => {
    const hours = canvas.getByRole('textbox', { name: 'Weekly Workload' });
    await fireEvent.change(hours, { target: { value: '12' } });
    const submit = canvas.getByRole('button', { name: 'Update Review' });
    await waitFor(() => expect(submit).toBeEnabled());
    await userEvent.click(submit);
    await waitFor(() => expect(submit).not.toBeInTheDocument());
  },
};
export const PartiallyFilled: Story = {
  args: {
    courseId: 'CS-6515',
    courseName: 'Introduction to Graduate Algorithms',
  },
  play: async ({ canvas, userEvent }) => {
    const page = within(document.body);
    for (const [field, value] of [
      ['Semester', 'Fall'],
      ['Year', '2024'],
    ]) {
      const input = canvas.getByLabelText(field);
      await userEvent.click(input);
      await userEvent.click(await page.findByRole('option', { name: value }));
      await expect(input).toHaveValue(value);
    }
    await expect(
      canvas.getByRole('button', { name: 'Submit Review' }),
    ).toBeDisabled();
  },
};
export const HighWorkloadCourse: Story = {
  args: {
    courseId: 'CS-6515',
    courseName: 'Introduction to Graduate Algorithms',
    reviewInput: {
      ...review,
      courseId: 'CS-6515',
      semesterId: 'sp',
      workload: 35,
      difficulty: 5,
      overall: 3,
    },
  },
};
export const EasyCourse: Story = {
  args: {
    courseId: 'CS-6035',
    courseName: 'Introduction to Information Security',
    reviewInput: {
      ...review,
      courseId: 'CS-6035',
      semesterId: 'sm',
      workload: 8,
      difficulty: 1,
      overall: 5,
    },
  },
};
export const MobileView: Story = {
  globals: { viewport: { value: 'mobile1' } },
};
