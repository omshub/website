import type { Meta, StoryObj } from '@storybook/react';
import { expect, fireEvent, within } from 'storybook/test';
import { Box } from '@mantine/core';
import SpotlightSearch from '@/components/SpotlightSearch';
import SearchButton from '../../../app/_components/SearchButton';
import { searchCourses } from '../../../.storybook/courses';

const meta = {
  title: 'General/SpotlightSearch',
  component: SpotlightSearch,
  parameters: { layout: 'fullscreen' },
  args: { courses: searchCourses },
  argTypes: { courses: { control: false } },
  decorators: [
    (Story) => (
      <>
        <Box bg='navy.5' py='xl'>
          <SearchButton />
        </Box>
        <Story />
      </>
    ),
  ],
} satisfies Meta<typeof SpotlightSearch>;

export default meta;
type Story = StoryObj<typeof meta>;

function search(query = '', result?: RegExp): Story['play'] {
  return async ({ canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole('button', { name: 'Search Courses' }),
    );
    const page = within(document.body);
    const field = await page.findByLabelText('Search courses');
    if (query) await fireEvent.change(field, { target: { value: query } });
    await expect(field).toHaveValue(query);
    if (result) await expect(await page.findByText(result)).toBeInTheDocument();
  };
}

export const Default: Story = { play: search() };
export const WithQuery: Story = { play: search('Machine') };
export const SearchByCourseId: Story = {
  play: search('CS-7637', /Knowledge-Based/),
};
export const SearchByAlias: Story = { play: search('KBAI', /Knowledge-Based/) };
export const NoResults: Story = {
  play: search('nonexistent course xyz', /No courses found/),
};
export const Closed: Story = {};
export const MobileView: Story = {
  play: search(),
  globals: { viewport: { value: 'mobile1' } },
};
export const MobileWithQuery: Story = {
  play: search('AI'),
  globals: { viewport: { value: 'mobile1' } },
};
