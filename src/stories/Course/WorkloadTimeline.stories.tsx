import type { Meta, StoryObj } from '@storybook/react';
import { Paper } from '@mantine/core';
import WorkloadTimeline from '../../../app/course/[courseid]/_components/WorkloadTimeline';
import { WorkloadPanel } from '../../../app/course/[courseid]/_components/WorkloadReading';

const meta = {
  title: 'Course/WorkloadTimeline',
  component: WorkloadTimeline,
  render: (args) => (
    <Paper className='mx-auto max-w-[42rem] overflow-hidden' withBorder>
      <WorkloadPanel title='Weekly workload (synthetic course data)'>
        <WorkloadTimeline {...args} />
      </WorkloadPanel>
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
    averageHours: '12.00',
    review: { hours: '11.0', count: 16 },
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
