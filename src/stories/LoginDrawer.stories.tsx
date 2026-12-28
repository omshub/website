import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { expect, fireEvent, userEvent, waitFor, within } from 'storybook/test';
import { Button } from '@mantine/core';
import { useFocusReturn } from '@mantine/hooks';
import LoginDrawer from '@/components/LoginDrawer';
import { student } from '../../.storybook/student';

function SignIn({ opened }: { opened: boolean }) {
  const [visible, setVisible] = useState(opened);
  useFocusReturn({ opened: visible });
  return (
    <>
      <Button onClick={() => setVisible(true)}>Sign In</Button>
      <LoginDrawer opened={visible} onClose={() => setVisible(false)} />
    </>
  );
}

const meta = {
  title: 'Components/LoginDrawer',
  component: LoginDrawer,
  parameters: { layout: 'fullscreen' },
  args: { opened: true },
  render: ({ opened }) => <SignIn key={String(opened)} opened={opened} />,
} satisfies Meta<typeof LoginDrawer>;

export default meta;
type Story = StoryObj<typeof LoginDrawer>;

async function sendCode(email: string) {
  const page = within(document.body);
  await fireEvent.change(await page.findByLabelText('Email address'), {
    target: { value: email },
  });
  await userEvent.click(page.getByRole('button', { name: 'Email me a code' }));
  return page;
}

async function enterCode() {
  const page = await sendCode(student.email);
  const dialog = await page.findByRole('dialog', { name: 'Enter Code' });
  await expect(within(dialog).getByRole('status')).toHaveTextContent(
    'Enter the 8-digit code from your email.',
  );
  return within(dialog).getAllByLabelText('Verification code');
}

export const Default: Story = {};
export const Closed: Story = { args: { opened: false } };
export const WithEmailError: Story = {
  play: async () => {
    const page = await sendCode('student');
    await waitFor(
      () =>
        expect(
          page.getByText('Please enter a valid email address'),
        ).toBeVisible(),
      { timeout: 6000 },
    );
  },
};
export const LoadingMagicLink: Story = {
  parameters: { pending: 'magic' },
  play: async () => {
    const page = await sendCode(student.email);
    await expect(page.getByLabelText('Email address')).toBeDisabled();
  },
};
export const LoadingGoogle: Story = {
  parameters: { pending: 'google' },
  play: async () => {
    const page = within(document.body);
    await userEvent.click(
      await page.findByRole('button', { name: 'Continue with Google' }),
    );
    await expect(page.getByLabelText('Email address')).toBeDisabled();
  },
};
export const LoadingGitHub: Story = {
  parameters: { pending: 'github' },
  play: async () => {
    const page = within(document.body);
    await userEvent.click(
      await page.findByRole('button', { name: 'Continue with GitHub' }),
    );
    await expect(page.getByLabelText('Email address')).toBeDisabled();
  },
};
export const OTPVerification: Story = {
  play: async () => {
    await expect(await enterCode()).toHaveLength(8);
  },
};
export const OTPVerificationLoading: Story = {
  parameters: { pending: 'otp' },
  play: async () => {
    const fields = await enterCode();
    await fireEvent.change(fields[0], { target: { value: '12345678' } });
    await expect(fields[0]).toBeDisabled();
  },
};
export const MobileView: Story = {
  globals: { viewport: { value: 'mobile1' } },
};
export const MobileViewOTP: Story = {
  ...OTPVerification,
  globals: { viewport: { value: 'mobile1' } },
};
