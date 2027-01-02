import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { expect } from 'storybook/test';
import { Anchor } from '@mantine/core';
import { IconMessageCircle } from '@tabler/icons-react';
import SiteLink from '@/components/SiteLink';
import PageSkeleton from '@/components/PageSkeleton';
import PageLayout from '../../../app/_components/PageLayout';
import PageState from '../../../app/_components/PageState';
import BrowserCourseData from '../../../app/_components/BrowserCourseData';
import CoursesTable from '../../../app/_components/CoursesTable';
import {
  coursePrograms,
  courseSpecializations,
} from '../../../app/_components/coursePrograms';
import { courses } from '../../../.storybook/courses';

const meta = {
  title: 'General/PageLayout',
  component: PageLayout,
  parameters: { layout: 'fullscreen' },
  args: {
    badge: 'Course catalog',
    title: 'Courses',
    description:
      'Compare workload, difficulty, and ratings across online programs.',
    size: 'xl',
    children: <PageSkeleton />,
  },
} satisfies Meta<typeof PageLayout>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Loading: Story = {};

export const EmptyReviews: Story = {
  args: {
    badge: 'Community reviews',
    title: 'Recent reviews',
    description:
      'The latest course reviews from the Georgia Tech OMS community.',
    size: 'lg',
    children: (
      <PageState
        icon={<IconMessageCircle size={30} />}
        order={2}
        title='No recent reviews'
        description='Be the first to share your course experience!'
      >
        <Anchor component={SiteLink} href='/course'>
          Browse courses
        </Anchor>
      </PageState>
    ),
  },
  globals: { theme: 'dark', viewport: { value: 'mobile1' } },
};

function RetryableCatalog() {
  const [load] = useState(() => {
    let firstAttempt = true;
    return async () => {
      if (firstAttempt) {
        await Promise.resolve();
        firstAttempt = false;
        throw new Error('Catalog unavailable');
      }
      return courses;
    };
  });
  return (
    <BrowserCourseData load={load}>
      {(rows) => (
        <CoursesTable
          rows={rows}
          coursePrograms={coursePrograms}
          specializations={courseSpecializations}
        />
      )}
    </BrowserCourseData>
  );
}

export const CatalogError: Story = {
  args: { children: <RetryableCatalog /> },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole('alert')).toHaveTextContent(
      'Could not load the course catalog',
    );
  },
};

export const RetryCatalog: Story = {
  args: CatalogError.args,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole('button', { name: 'Retry' }));
    await expect(await canvas.findByRole('table')).toBeVisible();
    await expect(canvas.queryByRole('alert')).not.toBeInTheDocument();
  },
};
