import type { Meta, StoryObj } from '@storybook/react';
import { LoginDrawerStory } from '../../.storybook/examples/LoginDrawerStory';

const meta: Meta<typeof LoginDrawerStory> = {
  title: 'Components/LoginDrawer',
  component: LoginDrawerStory,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component: 'Login drawer with email OTP authentication and social login providers (Google, GitHub).',
      },
    },
  },
  argTypes: {
    opened: { control: 'boolean' },
    isLoading: { control: 'boolean' },
    loadingProvider: {
      control: 'select',
      options: [null, 'magic', 'otp', 'google', 'github'],
    },
    emailError: { control: 'text' },
    otpSent: { control: 'boolean' },
  },
};

export default meta;
type Story = StoryObj<typeof LoginDrawerStory>;

// Default opened state
export const Default: Story = {
  args: {
    opened: true,
  },
};

// Closed state (shows how to trigger)
export const Closed: Story = {
  args: {
    opened: false,
  },
};

// With email validation error
export const WithEmailError: Story = {
  args: {
    opened: true,
    emailError: 'Please enter a valid email address',
  },
};

// Loading state - magic link
export const LoadingMagicLink: Story = {
  args: {
    opened: true,
    isLoading: true,
    loadingProvider: 'magic',
  },
};

// Loading state - Google
export const LoadingGoogle: Story = {
  args: {
    opened: true,
    isLoading: true,
    loadingProvider: 'google',
  },
};

// Loading state - GitHub
export const LoadingGitHub: Story = {
  args: {
    opened: true,
    isLoading: true,
    loadingProvider: 'github',
  },
};

// OTP Verification View
export const OTPVerification: Story = {
  args: {
    opened: true,
    otpSent: true,
  },
};

// OTP Verification - Loading
export const OTPVerificationLoading: Story = {
  args: {
    opened: true,
    otpSent: true,
    isLoading: true,
    loadingProvider: 'otp',
  },
};

// Mobile view
export const MobileView: Story = {
  args: {
    opened: true,
  },
  globals: {
    viewport: { value: 'mobile1' },
  },
};

// Mobile view - OTP
export const MobileViewOTP: Story = {
  args: {
    opened: true,
    otpSent: true,
  },
  globals: {
    viewport: { value: 'mobile1' },
  },
};
