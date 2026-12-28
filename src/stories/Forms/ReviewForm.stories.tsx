import type { Meta, StoryObj } from '@storybook/react';
import { Box } from '@mantine/core';
import type { TRatingScale, TSemesterId } from '@/lib/types';
import { ReviewFormStory } from '../../../.storybook/examples/ReviewFormStory';

const meta: Meta<typeof ReviewFormStory> = {
  title: 'Forms/ReviewForm',
  component: ReviewFormStory,
  parameters: {
    docs: {
      description: {
        component: 'Form for submitting or editing course reviews with ratings, workload, and rich text body.',
      },
    },
  },
  argTypes: {
    isEditMode: { control: 'boolean' },
    isSubmitting: { control: 'boolean' },
    initialYear: { control: { type: 'range', min: 2018, max: 2025 } },
    initialSemester: { control: 'select', options: ['sp', 'sm', 'fa'] },
    initialWorkload: { control: { type: 'range', min: 1, max: 60 } },
    initialDifficulty: { control: { type: 'range', min: 1, max: 5 } },
    initialOverall: { control: { type: 'range', min: 1, max: 5 } },
  },
  decorators: [
    (Story) => (
      <Box p="md" maw={800} mx="auto">
        <Story />
      </Box>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof ReviewFormStory>;

// Empty form (new review)
export const Default: Story = {
  args: {
    courseId: 'CS-7637',
    courseName: 'Knowledge-Based AI',
  },
};

// Edit mode with pre-filled values
export const EditMode: Story = {
  args: {
    courseId: 'CS-7637',
    courseName: 'Knowledge-Based AI',
    isEditMode: true,
    initialYear: 2024,
    initialSemester: 'fa' as TSemesterId,
    initialWorkload: 15,
    initialDifficulty: 3 as TRatingScale,
    initialOverall: 4 as TRatingScale,
    initialBody: 'This course was great! I learned a lot about AI concepts.',
  },
};

// Form in submitting state
export const Submitting: Story = {
  args: {
    courseId: 'CS-6750',
    courseName: 'Human-Computer Interaction',
    isSubmitting: true,
    initialYear: 2024,
    initialSemester: 'sp' as TSemesterId,
    initialWorkload: 10,
    initialDifficulty: 2 as TRatingScale,
    initialOverall: 5 as TRatingScale,
  },
};

// Partially filled form
export const PartiallyFilled: Story = {
  args: {
    courseId: 'CS-6515',
    courseName: 'Graduate Algorithms',
    initialYear: 2024,
    initialSemester: 'fa' as TSemesterId,
  },
};

// High workload course
export const HighWorkloadCourse: Story = {
  args: {
    courseId: 'CS-6515',
    courseName: 'Graduate Algorithms',
    initialYear: 2024,
    initialSemester: 'sp' as TSemesterId,
    initialWorkload: 35,
    initialDifficulty: 5 as TRatingScale,
    initialOverall: 3 as TRatingScale,
  },
};

// Easy course
export const EasyCourse: Story = {
  args: {
    courseId: 'CS-6035',
    courseName: 'Intro to Information Security',
    initialYear: 2024,
    initialSemester: 'sm' as TSemesterId,
    initialWorkload: 8,
    initialDifficulty: 1 as TRatingScale,
    initialOverall: 5 as TRatingScale,
  },
};

// Mobile view
export const MobileView: Story = {
  args: {
    courseId: 'CS-7637',
    courseName: 'Knowledge-Based AI',
  },
  globals: {
    viewport: { value: 'mobile1' },
  },
};
