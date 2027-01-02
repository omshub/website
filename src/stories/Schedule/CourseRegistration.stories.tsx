import type { Meta, StoryObj } from '@storybook/react';
import { Box } from '@mantine/core';
import { expect } from 'storybook/test';
import CourseRegistration from '../../../app/course/[courseid]/_components/CourseRegistration';
import { serveSchedule } from './fixtures';

const meta = {
  title: 'Course/CourseRegistration',
  component: CourseRegistration,
  parameters: { layout: 'fullscreen', docs: { story: { inline: false } } },
  args: { courseId: 'CS-6250' },
  decorators: [
    (Story) => (
      <Box bg='navy.5' p='lg'>
        <Story />
      </Box>
    ),
  ],
  beforeEach({ parameters }) {
    return serveSchedule({ missingSnapshot: parameters.missingSnapshot });
  },
} satisfies Meta<typeof CourseRegistration>;

export default meta;
type Story = StoryObj<typeof meta>;

export const MultipleSections: Story = {
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByRole('button', {
        name: 'Copy CRN 27511 for section O01, Fall 2025',
      }),
    ).toHaveTextContent('O01');
    await expect(
      canvas.getByRole('button', {
        name: 'Copy CRN 27512 for section O02, Fall 2025',
      }),
    ).toHaveTextContent('O02');
  },
};

export const NotOffered: Story = {
  args: { courseId: 'CS-6035' },
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByText('Not offered this term'),
    ).toBeVisible();
    await expect(canvas.getByText('Fall 2025')).toBeVisible();
    await expect(
      canvas.getByRole('link', { name: 'Schedule' }),
    ).toHaveAttribute('href', '/schedule');
    await expect(canvas.queryByRole('button')).toBeNull();
  },
};

export const Unavailable: Story = {
  parameters: { missingSnapshot: true },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole('alert')).toHaveTextContent(
      'CRN unavailable',
    );
    await expect(canvas.getByRole('button', { name: 'Retry' })).toBeVisible();
    await expect(canvas.queryByText('Not offered this term')).toBeNull();
  },
};
