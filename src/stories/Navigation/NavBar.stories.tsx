import type { Meta, StoryObj } from '@storybook/react';
import { within, userEvent, expect } from 'storybook/test';
import { NavBarStory } from '../../../.storybook/examples/NavBarStory';

const meta: Meta<typeof NavBarStory> = {
  title: 'Navigation/NavBar',
  component: NavBarStory,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component: 'Main navigation bar with OMSHub logo, navigation links (Recents, Schedule, About), search button, theme toggle, and user authentication.',
      },
    },
  },
  argTypes: {
    isLoggedIn: { control: 'boolean' },
    isDarkMode: { control: 'boolean' },
    userName: { control: 'text' },
    userEmail: { control: 'text' },
    userPhoto: { control: 'text' },
  },
};

export default meta;
type Story = StoryObj<typeof NavBarStory>;

// Logged out state
export const LoggedOut: Story = {
  args: {
    isLoggedIn: false,
  },
};

// Logged in state
export const LoggedIn: Story = {
  args: {
    isLoggedIn: true,
    userName: 'George Burdell',
    userEmail: 'gburdell@gatech.edu',
  },
};

// Logged in with custom photo
export const WithCustomPhoto: Story = {
  args: {
    isLoggedIn: true,
    userName: 'Photo User',
    userEmail: 'photo@gatech.edu',
    userPhoto: 'https://i.pravatar.cc/150?img=3',
  },
};

// Dark mode
export const DarkMode: Story = {
  args: {
    isLoggedIn: true,
    isDarkMode: true,
    userName: 'Night Owl',
    userEmail: 'owl@gatech.edu',
  },
};

// Interaction test: Theme toggle
export const ThemeToggleInteraction: Story = {
  args: {
    isLoggedIn: false,
    isDarkMode: false,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    // Find and click the theme toggle button
    const themeToggle = canvas.getByRole('button', { name: /toggle light\/dark mode/i });
    await expect(themeToggle).toBeInTheDocument();

    // Click to toggle theme
    await userEvent.click(themeToggle);
  },
};

// Interaction test: Sign In button
export const SignInInteraction: Story = {
  args: {
    isLoggedIn: false,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    // Find the Sign In button
    const signInButton = canvas.getByRole('button', { name: /sign in/i });
    await expect(signInButton).toBeInTheDocument();

    // Click sign in button
    await userEvent.click(signInButton);
  },
};

// Interaction test: Search button
export const SearchInteraction: Story = {
  args: {
    isLoggedIn: false,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    // Find the search button (contains "Search courses..." text)
    const searchButton = canvas.getByText('Search courses...');
    await expect(searchButton).toBeInTheDocument();

    // Click search
    await userEvent.click(searchButton);
  },
};

// Mobile view
export const MobileView: Story = {
  args: {
    isLoggedIn: true,
    userName: 'Mobile User',
    userEmail: 'mobile@gatech.edu',
  },
  globals: {
    viewport: { value: 'mobile1' },
  },
};
