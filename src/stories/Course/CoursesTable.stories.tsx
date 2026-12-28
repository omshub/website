import type { Meta, StoryObj } from '@storybook/react';
import CoursesTable from '../../../app/_components/CoursesTable';
import { courses } from '../../../.storybook/courses';

const meta = {
  title: 'Course/CoursesTable',
  component: CoursesTable,
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof CoursesTable>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { args: { rows: courses } };
export const Empty: Story = { args: { rows: [] } };
export const SingleCourse: Story = { args: { rows: [courses[0]] } };
export const WithMissingData: Story = {
  args: {
    rows: courses.filter(
      (course) => !course.numReviews || course.courseId === 'CS-7641',
    ),
  },
};
export const HighWorkloadCourses: Story = {
  args: {
    rows: courses.filter(
      ({ avgWorkload }) => avgWorkload !== null && avgWorkload >= 15,
    ),
  },
};
export const EasyCourses: Story = {
  args: {
    rows: courses.filter(
      ({ avgDifficulty }) => avgDifficulty !== null && avgDifficulty < 2.5,
    ),
  },
};
