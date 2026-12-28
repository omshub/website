import type { Meta, StoryObj } from '@storybook/react';
import HeroSection from '../../../app/_components/HeroSection';
import { withSearch } from '../../../.storybook/search';

const meta: Meta<typeof HeroSection> = {
  title: 'Home/HeroSection',
  component: HeroSection,
  decorators: [withSearch],
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'Hero section for the home page with background image, program badge, title, description, stats cards, and search button.',
      },
    },
  },
  argTypes: {
    stats: {
      description: 'Statistics to display in the hero section',
    },
  },
};

export default meta;
type Story = StoryObj<typeof HeroSection>;

// Default with realistic stats
export const Default: Story = {
  args: {
    stats: {
      totalCourses: 128,
      totalReviews: 5420,
      hoursSuffered: 82500,
    },
  },
};

// New program with few courses
export const NewProgram: Story = {
  args: {
    stats: {
      totalCourses: 15,
      totalReviews: 120,
      hoursSuffered: 1800,
    },
  },
};

// Large numbers
export const LargeNumbers: Story = {
  args: {
    stats: {
      totalCourses: 250,
      totalReviews: 25000,
      hoursSuffered: 500000,
    },
  },
};

// Zero state
export const ZeroState: Story = {
  args: {
    stats: {
      totalCourses: 0,
      totalReviews: 0,
      hoursSuffered: 0,
    },
  },
};

// Mobile view
export const MobileView: Story = {
  args: {
    stats: {
      totalCourses: 128,
      totalReviews: 5420,
      hoursSuffered: 82500,
    },
  },
  globals: {
    viewport: { value: 'mobile1' },
  },
};

// Tablet view
export const TabletView: Story = {
  args: {
    stats: {
      totalCourses: 128,
      totalReviews: 5420,
      hoursSuffered: 82500,
    },
  },
  globals: {
    viewport: { value: 'tablet' },
  },
};
