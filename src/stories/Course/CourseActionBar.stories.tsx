import type { Meta, StoryObj } from '@storybook/react';
import { Box } from '@mantine/core';
import { CourseActionBarStory } from '../../../.storybook/examples/CourseActionBarStory';

const meta: Meta<typeof CourseActionBarStory> = {
  title: 'Course/CourseActionBar',
  component: CourseActionBarStory,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component: 'A floating action bar for course pages that appears when scrolling. Shows course info, bookmark toggle, copy menu, random review button, scroll to top, and add review button.',
      },
    },
  },
  globals: {
    backgrounds: { value: 'light' },
  },
  argTypes: {
    courseId: {
      control: 'text',
      description: 'The course ID (e.g., CS-7637)',
    },
    courseName: {
      control: 'text',
      description: 'The full course name',
    },
    isLoggedIn: {
      control: 'boolean',
      description: 'Whether the user is logged in (controls Add Review button visibility)',
    },
    reviewCount: {
      control: { type: 'number', min: 0 },
      description: 'Number of reviews (Random Review button shows when > 1)',
    },
    isBookmarked: {
      control: 'boolean',
      description: 'Initial bookmark state',
    },
    onAddReview: {
      action: 'onAddReview',
      description: 'Callback when Add Review button is clicked',
    },
  },
  decorators: [
    (Story) => (
      <Box p="xl" style={{ minWidth: 600 }}>
        <Story />
      </Box>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof CourseActionBarStory>;

// Default - basic course info
export const Default: Story = {
  args: {
    courseId: 'CS-7637',
    courseName: 'Knowledge-Based AI',
    isLoggedIn: false,
    reviewCount: 0,
    isBookmarked: false,
  },
};

// LoggedIn - with Add Review button visible
export const LoggedIn: Story = {
  args: {
    courseId: 'CS-7637',
    courseName: 'Knowledge-Based AI',
    isLoggedIn: true,
    reviewCount: 0,
    isBookmarked: false,
    onAddReview: () => console.log('onAddReview'),
  },
};

// WithManyReviews - shows random review button
export const WithManyReviews: Story = {
  args: {
    courseId: 'CS-6750',
    courseName: 'Human-Computer Interaction',
    isLoggedIn: false,
    reviewCount: 50,
    isBookmarked: false,
  },
};

// Bookmarked - shows bookmarked state
export const Bookmarked: Story = {
  args: {
    courseId: 'CS-7641',
    courseName: 'Machine Learning',
    isLoggedIn: false,
    reviewCount: 25,
    isBookmarked: true,
  },
};

// FullFeatured - all features enabled
export const FullFeatured: Story = {
  args: {
    courseId: 'CS-6515',
    courseName: 'Graduate Algorithms',
    isLoggedIn: true,
    reviewCount: 100,
    isBookmarked: true,
    onAddReview: () => console.log('onAddReview'),
  },
};

// Long course name - tests truncation
export const LongCourseName: Story = {
  args: {
    courseId: 'CS-8803-O01',
    courseName: 'Special Topics: Artificial Intelligence Techniques for Robotics',
    isLoggedIn: true,
    reviewCount: 15,
    isBookmarked: false,
    onAddReview: () => console.log('onAddReview'),
  },
};

// Mobile view
export const MobileView: Story = {
  args: {
    courseId: 'CS-7637',
    courseName: 'Knowledge-Based AI',
    isLoggedIn: true,
    reviewCount: 50,
    isBookmarked: false,
    onAddReview: () => console.log('onAddReview'),
  },
  globals: {
    viewport: { value: 'mobile1' },
  },
  decorators: [
    (Story) => (
      <Box p="sm" style={{ maxWidth: 375 }}>
        <Story />
      </Box>
    ),
  ],
};
