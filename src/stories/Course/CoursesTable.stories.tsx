import type { Meta, StoryObj } from '@storybook/react';
import { expect, within } from 'storybook/test';
import {
  coursePrograms,
  courseSpecializations,
} from '../../../app/_components/coursePrograms';
import CoursesTable from '../../../app/_components/CoursesTable';
import { courses } from '../../../.storybook/courses';

const meta = {
  title: 'Course/CoursesTable',
  component: CoursesTable,
  args: { coursePrograms, specializations: courseSpecializations },
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof CoursesTable>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { args: { rows: courses } };
export const ByProgram: Story = {
  args: { rows: courses },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('combobox', { name: 'Program' }));
    await userEvent.click(
      await within(document.body).findByRole('option', { name: 'OMSCY' }),
    );
    await expect(canvas.getByRole('status')).toHaveTextContent(
      '3 courses in OMSCY',
    );
    await expect(canvas.getByText('CS-6035')).toBeVisible();
    await expect(canvas.queryByText('CS-6515')).not.toBeInTheDocument();

    await userEvent.click(
      canvas.getByRole('combobox', { name: 'Specialization' }),
    );
    await userEvent.click(
      await within(document.body).findByRole('option', {
        name: 'Information Security',
      }),
    );
    await expect(canvas.getByRole('status')).toHaveTextContent(
      '2 courses in Information Security',
    );
    await expect(canvas.getByText('CS-6035')).toBeVisible();
    await expect(canvas.getByText('CS-6250')).toBeVisible();
    await expect(canvas.queryByText('CS-6750')).not.toBeInTheDocument();

    await userEvent.click(
      canvas.getByRole('button', { name: 'Clear specialization' }),
    );
    await expect(canvas.getByRole('status')).toHaveTextContent(
      '3 courses in OMSCY',
    );
    await expect(canvas.getByText('CS-6750')).toBeVisible();
  },
};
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
