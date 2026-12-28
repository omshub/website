import type { Meta, StoryObj } from '@storybook/react';
import { CoursesTableStory, mockCourses } from '../../../.storybook/examples/CoursesTableStory';

const meta: Meta<typeof CoursesTableStory> = {
  title: 'Course/CoursesTable',
  component: CoursesTableStory,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component: 'Sortable table displaying all OMS courses with difficulty, workload, rating, and review count. Features sortable columns and visual indicators for metrics.',
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof CoursesTableStory>;

// Default with all courses
export const Default: Story = {
  args: {
    courses: mockCourses,
  },
};

// Empty state
export const Empty: Story = {
  args: {
    courses: [],
  },
};

// Single course
export const SingleCourse: Story = {
  args: {
    courses: [mockCourses[0]],
  },
};

// Courses with missing data
export const WithMissingData: Story = {
  args: {
    courses: [
      ...mockCourses.slice(0, 3),
      {
        courseId: 'CS-8803-NEW',
        name: 'New Special Topics Course',
        avgDifficulty: null,
        avgWorkload: null,
        avgOverall: null,
        numReviews: 0,
        url: null,
      },
    ],
  },
};

// High workload courses
export const HighWorkloadCourses: Story = {
  args: {
    courses: mockCourses.filter(c => (c.avgWorkload || 0) >= 15),
  },
};

// Easy courses
export const EasyCourses: Story = {
  args: {
    courses: mockCourses.filter(c => (c.avgDifficulty || 5) < 2.5),
  },
};
