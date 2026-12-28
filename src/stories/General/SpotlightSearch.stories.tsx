import type { Meta, StoryObj } from '@storybook/react';
import { SpotlightSearchStory } from '../../../.storybook/examples/SpotlightSearchStory';

const meta: Meta<typeof SpotlightSearchStory> = {
  title: 'General/SpotlightSearch',
  component: SpotlightSearchStory,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component: 'Spotlight search modal for finding courses with stats preview.',
      },
    },
  },
  argTypes: {
    isOpen: { control: 'boolean' },
    searchQuery: { control: 'text' },
    isMobile: { control: 'boolean' },
  },
};

export default meta;
type Story = StoryObj<typeof SpotlightSearchStory>;

export const Default: Story = {
  args: {
    isOpen: true,
    searchQuery: '',
    isMobile: false,
  },
};

export const WithQuery: Story = {
  args: {
    isOpen: true,
    searchQuery: 'Machine',
    isMobile: false,
  },
};

export const SearchByCourseId: Story = {
  args: {
    isOpen: true,
    searchQuery: 'CS-7637',
    isMobile: false,
  },
};

export const SearchByAlias: Story = {
  args: {
    isOpen: true,
    searchQuery: 'KBAI',
    isMobile: false,
  },
};

export const NoResults: Story = {
  args: {
    isOpen: true,
    searchQuery: 'nonexistent course xyz',
    isMobile: false,
  },
};

export const Closed: Story = {
  args: {
    isOpen: false,
    searchQuery: '',
    isMobile: false,
  },
};

export const MobileView: Story = {
  args: {
    isOpen: true,
    searchQuery: '',
    isMobile: true,
  },
  globals: {
    viewport: { value: 'mobile1' },
  },
};

export const MobileWithQuery: Story = {
  args: {
    isOpen: true,
    searchQuery: 'AI',
    isMobile: true,
  },
  globals: {
    viewport: { value: 'mobile1' },
  },
};
