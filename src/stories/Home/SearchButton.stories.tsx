import type { Meta, StoryObj } from '@storybook/react';
import { Box } from '@mantine/core';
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
export const HoverState: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.hover(
      canvas.getByRole('button', { name: 'Search Courses' }),
    );
  },
};
export const MacKeyboardShortcut: Story = {
  name: 'Mac keyboard shortcut (same hint on all platforms)',
  parameters: {
    docs: {
      description: {
        story:
          'The home button always shows Ctrl+K. Spotlight accepts the platform modifier.',
      },
    },
  },
};
export const MobileView: Story = {
  globals: { viewport: { value: 'mobile1' } },
};
