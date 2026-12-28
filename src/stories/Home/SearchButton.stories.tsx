import type { Meta, StoryObj } from '@storybook/react';
import { Box } from '@mantine/core';
import { expect, waitFor, within } from 'storybook/test';
import SearchButton from '../../../app/_components/SearchButton';
import { withSearch } from '../../../.storybook/search';

const meta = {
  title: 'Home/SearchButton',
  component: SearchButton,
  decorators: [
    withSearch,
    (Story) => (
      <Box bg='navy.5' py='xl'>
        <Story />
      </Box>
    ),
  ],
} satisfies Meta<typeof SearchButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
async function focusedSearch() {
  const page = within(document.body);
  const dialog = await page.findByRole('dialog', { name: 'Course search' });
  const input = within(dialog).getByRole('textbox', { name: 'Search courses' });
  await waitFor(() => expect(input).toHaveFocus());
  return input;
}

export const HoverState: Story = {
  name: 'Keyboard focus and search with Enter',
  play: async ({ canvas, userEvent }) => {
    const button = canvas.getByRole('button', { name: 'Search Courses' });
    await userEvent.hover(button);
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    const input = await focusedSearch();
    await userEvent.type(input, 'KBAI');
    await expect(input).toHaveValue('KBAI');
  },
};
export const MacKeyboardShortcut: Story = {
  name: 'Search opened with /',
  play: async ({ userEvent }) => {
    await userEvent.keyboard('/');
    await focusedSearch();
  },
};
export const MobileView: Story = {
  globals: { viewport: { value: 'mobile1' } },
};
