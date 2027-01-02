import type { Meta, StoryObj } from '@storybook/react';
import { Paper } from '@mantine/core';
import WorkloadTimeline from '../../../app/course/[courseid]/_components/WorkloadTimeline';

const meta = {
  title: 'Course/WorkloadTimeline',
  component: WorkloadTimeline,
  render: (args) => (
    <Paper className='mx-auto max-w-[69.25rem]' withBorder>
      <WorkloadTimeline {...args} />
    </Paper>
  ),
} satisfies Meta<typeof WorkloadTimeline>;

export default meta;
type Story = StoryObj<typeof meta>;

export const SyntheticCourse: Story = {
  args: {
    terms: [
      {
        term: 'Spring 2025',
        slot: 2025 * 3,
        section: 'O01',
        hours: 10,
        responses: 24,
      },
      {
        term: 'Fall 2025',
        slot: 2025 * 3 + 2,
        section: 'O02',
        hours: 14,
        responses: 37,
      },
    ],
    reports: {
      [2024 * 3 + 2]: [[8, 2]],
      [2025 * 3]: [
        [12, 1],
        [14, 1],
      ],
      [2025 * 3 + 2]: [
        [10, 10],
        [16, 1],
      ],
      [2026 * 3]: [[18, 1]],
    },
  },
};

export const SingleSemester: Story = {
  args: {
    terms: [
      {
        term: 'Fall 2023',
        slot: 2023 * 3 + 2,
        section: 'O01',
        hours: 0,
        responses: 48,
      },
    ],
    reports: null,
  },
};

export const DenseHistory: Story = {
  args: {
    terms: SyntheticCourse.args.terms,
    reports: {
      [2014 * 3 + 2]: [[0, 1]],
      [2016 * 3]: [[50, 1]],
      [2020 * 3 + 1]: [
        [10, 12],
        [20, 41],
        [30, 6],
      ],
      [2025 * 3 + 2]: [[14, 10]],
      [2026 * 3]: [[100, 1]],
    },
  },
};
