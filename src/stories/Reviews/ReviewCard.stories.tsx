import type { Meta, StoryObj } from '@storybook/react';
import { Box, SimpleGrid } from '@mantine/core';
import ReviewCard from '@/components/ReviewCard';
import { review } from '../../../.storybook/review';
import { student } from '../../../.storybook/student';

const meta = {
  title: 'Reviews/ReviewCard',
  component: ReviewCard,
  args: {
    ...review,
    courseName: 'Knowledge-Based Artificial Intelligence: Cognitive Systems',
  },
  argTypes: {
    overall: { control: { type: 'range', min: 1, max: 5, step: 1 } },
    difficulty: { control: { type: 'range', min: 1, max: 5, step: 1 } },
    workload: { control: { type: 'range', min: 1, max: 60, step: 1 } },
    semesterId: { control: 'select', options: ['sp', 'sm', 'fa'] },
  },
  decorators: [
    (Story) => (
      <Box maw={900} mx='auto'>
        <Story />
      </Box>
    ),
  ],
} satisfies Meta<typeof ReviewCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { args: { overall: 5 } };
export const ExcellentReview: Story = {
  args: {
    courseId: 'CS-6750',
    courseName: 'Human-Computer Interaction',
    semesterId: 'sp',
    overall: 5,
    difficulty: 1,
    workload: 8,
    body: 'Peer feedback helped me improve each prototype. I could finish the readings on weeknights.',
  },
};
export const PoorReview: Story = {
  args: {
    courseId: 'CS-6515',
    courseName: 'Introduction to Graduate Algorithms',
    year: 2023,
    overall: 2,
    difficulty: 5,
    workload: 25,
    isGTVerifiedReviewer: false,
    body: 'I needed more practice with proofs before taking this course. The weekly problem sets took most of my weekend.',
  },
};
export const LegacyReview: Story = {
  args: {
    courseId: 'CS-7641',
    courseName: 'Machine Learning',
    year: 2019,
    semesterId: 'sm',
    created: Date.UTC(2019, 7, 15),
    isLegacy: true,
    isGTVerifiedReviewer: false,
    difficulty: 4,
    workload: 20,
    body: 'The projects took longer than I expected, especially the reports.',
  },
};
export const OwnerView: Story = { parameters: { student } };
export const LongReviewWithMarkdown: Story = {
  args: {
    courseId: 'CS-6250',
    courseName: 'Computer Networks',
    workload: 12,
    body: `## Course overview

The labs helped me understand how routers choose a path. I kept a notebook of packet traces so I could compare results after changing the configuration.

### What helped

- Start each project before the weekend.
- Read the troubleshooting notes before changing the topology.
- Compare the **expected route** with the packet trace.

### Preparing for exams

1. Draw a small network on paper.
2. Calculate each forwarding table by hand.
3. Check the results against the lab.

I spent about twelve hours a week on the course, with a few longer weeks near the end of the term.`,
  },
};
export const SummerSemester: Story = {
  args: {
    courseId: 'CS-6035',
    courseName: 'Introduction to Information Security',
    semesterId: 'sm',
    difficulty: 2,
    workload: 18,
    isGTVerifiedReviewer: false,
    body: 'The shorter term meant two deadlines in some weeks. I blocked out extra time for labs.',
  },
};
export const HighWorkload: Story = {
  args: {
    courseId: 'CS-6515',
    courseName: 'Introduction to Graduate Algorithms',
    semesterId: 'sp',
    overall: 3,
    difficulty: 5,
    workload: 35,
    body: 'I spent most of my time working through proofs and checking solutions with my study group.',
  },
};
export const ReviewsGrid: Story = {
  render: (args) => (
    <SimpleGrid cols={{ base: 1, md: 2 }} spacing='lg'>
      <ReviewCard {...args} />
      <ReviewCard
        {...args}
        reviewId='second-review'
        courseId='CS-7641'
        courseName='Machine Learning'
        body='I learned the most from comparing models on the same data set.'
        difficulty={4}
        workload={20}
        isGTVerifiedReviewer={false}
      />
    </SimpleGrid>
  ),
};
export const MobileView: Story = {
  globals: { viewport: { value: 'mobile1' } },
};
