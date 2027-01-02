import { useState } from 'react';
import { Button, Container } from '@mantine/core';
import type { Meta, StoryObj } from '@storybook/react';
import { expect, waitFor } from 'storybook/test';
import CourseCompare from '@/components/CourseCompare/CourseCompare';
import { buildComparePayload } from '@/lib/compareAggregation';
import { courses, searchCourses } from '../../../.storybook/courses';

type Scenario = {
  selection: string[];
  catalogState: 'available' | 'unavailable' | 'loading';
};

function Comparison({ selection, catalogState }: Scenario) {
  const [ids, select] = useState(selection);
  const [open, setOpen] = useState(true);
  const [state, setState] = useState(catalogState);
  const available = state === 'available';
  if (!open)
    return <Button onClick={() => setOpen(true)}>Compare courses</Button>;
  return (
    <CourseCompare
      key={`${state}:${ids.join(',')}`}
      anchorCourseId={ids[0]}
      catalog={available ? courses : []}
      selection={ids}
      onSelectionChange={select}
      onClose={() => setOpen(false)}
      catalogLoading={state === 'loading'}
      catalogAvailable={available}
      onRetryCatalog={() => setState('available')}
      initialCompare={
        available
          ? buildComparePayload({
              ids,
              catalog: searchCourses,
              stats: searchCourses,
              statsAvailable: true,
              reviewRows: [],
              reviewDataAvailable: false,
              schedule: { term: '202508', termName: 'Fall 2025' },
              snapshot: {
                courses: { 'CS-6250': { sections: ['O01', 'O02'] } },
              },
            })
          : null
      }
    />
  );
}

const meta = {
  title: 'Course/CourseCompare',
  component: Comparison,
  // Chromatic hosts each build on a different origin. Assert the full URL in play.
  parameters: {
    chromatic: { ignoreSelectors: ['input[data-compare-share-link]'] },
  },
  args: { selection: ['CS-6250', 'CS-7641'], catalogState: 'available' },
  render: (args) => (
    <Container size='xl'>
      <Comparison
        key={`${args.catalogState}:${args.selection.join(',')}`}
        {...args}
      />
    </Container>
  ),
} satisfies Meta<typeof Comparison>;

export default meta;
type Story = StoryObj<typeof meta>;

async function checkShareLink(field: HTMLElement, ids: string) {
  await expect(field).toBeVisible();
  await waitFor(() =>
    expect(field).toHaveValue(
      `${location.origin}/course/CS-6250?compare=${ids}`,
    ),
  );
}

export const SideBySide: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText('32.0 h/wk')).toBeVisible();
    await checkShareLink(
      canvas.getByLabelText('Share link'),
      'CS-6250,CS-7641',
    );
  },
};

export const MissingWorkloadAtLimit: Story = {
  args: { selection: ['CS-6250', 'CS-7641', 'CS-6603'] },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/2 of 3 compared courses/)).toBeVisible();
    await checkShareLink(
      canvas.getByLabelText('Share link'),
      'CS-6250,CS-7641,CS-6603',
    );
    await expect(canvas.getByText('32.0 h/wk')).toBeVisible();
    await expect(
      canvas.queryByRole('button', { name: 'Add to compare' }),
    ).not.toBeInTheDocument();
  },
};

export const RemoveCourse: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole('button', { name: 'Remove CS-7641 from comparison' }),
    );
    await expect(canvas.getByText(/1 of 1 compared course/)).toBeVisible();
    await checkShareLink(canvas.getByLabelText('Share link'), 'CS-6250');
    await expect(
      canvas.getByRole('button', { name: 'Add to compare' }),
    ).toBeEnabled();
  },
};

export const CatalogUnavailable: Story = {
  args: { catalogState: 'unavailable' },
  globals: { viewport: { value: 'mobile1' } },
};

export const RetryCatalog: Story = {
  args: { catalogState: 'unavailable' },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole('button', { name: 'Retry catalog' }),
    );
    await checkShareLink(
      canvas.getByLabelText('Share link'),
      'CS-6250,CS-7641',
    );
    await expect(canvas.getByText('32.0 h/wk')).toBeVisible();
  },
};

export const Loading: Story = { args: { catalogState: 'loading' } };
