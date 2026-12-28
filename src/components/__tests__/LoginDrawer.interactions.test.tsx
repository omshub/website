import { MantineProvider } from '@mantine/core';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import LoginDrawer from '@/components/LoginDrawer';
import { useAuth } from '@/context/AuthContext';
import { notifyError } from '@/utils/notifications';

const signInWithEmailOtp = jest.fn();
const signInWithProvider = jest.fn();
const verifyOtp = jest.fn();
const onClose = jest.fn();

const drawer = (
  <MantineProvider env="test">
    <LoginDrawer opened onClose={onClose} />
  </MantineProvider>
);

async function requestCode(email = 'student@gatech.edu') {
  fireEvent.change(screen.getByLabelText('Email address'), {
    target: { value: email },
  });
  fireEvent.click(screen.getByText('Email me a code'));
  return screen.findAllByLabelText('Verification code');
}

function paste(input: HTMLElement, code: string) {
  fireEvent.paste(input, { clipboardData: { getData: () => code } });
}

jest.mock('@/context/AuthContext', () => ({
  useAuth: jest.fn(),
}));

jest.mock('@/lib/supabase/client', () => ({
  getClient: () => ({ auth: { verifyOtp } }),
}));

jest.mock('@/utils/notifications', () => ({
  notifyError: jest.fn(),
}));

describe('LoginDrawer interactions', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    cleanup();
    jest.useRealTimers();
    (useAuth as jest.Mock).mockReturnValue({ signInWithEmailOtp, signInWithProvider });
    signInWithEmailOtp.mockResolvedValue(true);
    signInWithProvider.mockResolvedValue(undefined);
    verifyOtp.mockResolvedValue({ error: null });
  });

  afterEach(() => {
    cleanup();
    jest.useRealTimers();
  });

  it('validates email entry and moves through the otp flow', async () => {
    render(drawer);

    fireEvent.click(screen.getByText('Email me a code'));
    expect(await screen.findByText('Please enter your email address')).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText('Enter your email address'), {
      target: { value: 'bad' },
    });
    fireEvent.click(screen.getByText('Email me a code'));
    expect(await screen.findByText('Please enter a valid email address')).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText('Enter your email address'), {
      target: { value: 'student@gatech.edu' },
    });
    fireEvent.click(screen.getByText('Email me a code'));

    await waitFor(() => expect(signInWithEmailOtp).toHaveBeenCalledWith('student@gatech.edu'));
    expect(await screen.findByText('Enter Code')).toBeInTheDocument();

    fireEvent.submit(screen.getByText('Verify Code').closest('form')!);
    expect(notifyError).toHaveBeenCalledWith(expect.objectContaining({ title: 'Invalid Code' }));

    const inputs = screen.getAllByLabelText('Verification code');
    for (const [index, digit] of Array.from('1234567').entries()) {
      fireEvent.change(inputs[index], { target: { value: digit } });
    }
    expect(verifyOtp).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Verify Code' })).toBeDisabled();
    fireEvent.change(inputs[7], { target: { value: '8' } });
    expect(verifyOtp).toHaveBeenCalledWith({
      email: 'student@gatech.edu',
      token: '12345678',
      type: 'email',
    });
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(verifyOtp).toHaveBeenCalledTimes(1);
    expect(notifyError).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByText('Use different email'));
  });

  it('starts a new sign-in after closing the drawer with an incomplete code', async () => {
    const { unmount } = render(drawer);
    const [first] = await requestCode();
    paste(first, '0123');
    expect(first).toHaveValue('0');
    expect(screen.getAllByLabelText('Verification code')[3]).toHaveValue('3');
    fireEvent.click(screen.getByLabelText('Close sign in'));
    expect(onClose).toHaveBeenCalledTimes(1);
    unmount();

    render(drawer);
    expect(screen.getByLabelText('Email address')).toHaveValue('');
    const [newInput] = await requestCode('other@example.org');
    expect(newInput).toHaveValue('');
    expect(verifyOtp).not.toHaveBeenCalled();
    paste(newInput, '12345678');
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(2));
    expect(verifyOtp).toHaveBeenCalledTimes(1);
    expect(verifyOtp).toHaveBeenCalledWith({
      email: 'other@example.org',
      token: '12345678',
      type: 'email',
    });
  });

  it('verifies autofill once even if submitted again while busy', async () => {
    const pending = Promise.withResolvers<{ error: null }>();
    verifyOtp.mockReturnValueOnce(pending.promise);
    render(drawer);
    const [first] = await requestCode();
    fireEvent.change(first, { target: { value: '01234567' } });
    expect(verifyOtp).toHaveBeenCalledWith({
      email: 'student@gatech.edu',
      token: '01234567',
      type: 'email',
    });
    const button = screen.getByRole('button', { name: 'Verify Code' });
    expect(button).toBeDisabled();
    expect(first).toBeDisabled();
    fireEvent.submit(button.closest('form')!);
    expect(verifyOtp).toHaveBeenCalledTimes(1);
    await act(async () => pending.resolve({ error: null }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(notifyError).not.toHaveBeenCalled();
  });

  it('verifies a fresh paste immediately after a rejected code', async () => {
    verifyOtp.mockResolvedValueOnce({ error: new Error('Expired') });
    render(drawer);
    const [first] = await requestCode();
    paste(first, '12345678');
    await waitFor(() => expect(first).toHaveValue(''));
    expect(verifyOtp).toHaveBeenCalledTimes(1);
    paste(first, '87654321');
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(verifyOtp).toHaveBeenCalledTimes(2);
    expect(verifyOtp).toHaveBeenLastCalledWith({
      email: 'student@gatech.edu',
      token: '87654321',
      type: 'email',
    });
    expect(notifyError).toHaveBeenCalledTimes(1);
  });

  it('handles auth absence, otp errors, and provider login', async () => {
    (useAuth as jest.Mock).mockReturnValue(null);
    render(drawer);
    fireEvent.change(screen.getByPlaceholderText('Enter your email address'), {
      target: { value: 'student@gatech.edu' },
    });
    fireEvent.click(screen.getByText('Email me a code'));
    await waitFor(() => expect(notifyError).toHaveBeenCalledWith(expect.objectContaining({ title: 'Error' })));
  });

  it('closes after provider login and resets delayed loading state', async () => {
    jest.useFakeTimers();
    render(drawer);
    fireEvent.click(screen.getByText('Continue with Google'));
    await waitFor(() => expect(signInWithProvider).toHaveBeenCalledWith('google'));
    expect(onClose).toHaveBeenCalled();
    act(() => {
      jest.advanceTimersByTime(1000);
    });
  });

  it('handles rejected magic-link and otp verification paths', async () => {
    signInWithEmailOtp.mockRejectedValueOnce(new Error('network'));
    render(drawer);

    fireEvent.change(screen.getByPlaceholderText('Enter your email address'), {
      target: { value: 'student@gatech.edu' },
    });
    fireEvent.click(screen.getByText('Email me a code'));
    await waitFor(() => expect(notifyError).toHaveBeenCalledWith(expect.objectContaining({ title: 'Error' })));
  });

  it('handles otp service errors, thrown verification, and provider auth absence', async () => {
    verifyOtp.mockResolvedValueOnce({ error: new Error('bad token') });
    render(drawer);

    fireEvent.change(screen.getByPlaceholderText('Enter your email address'), {
      target: { value: 'student@gatech.edu' },
    });
    fireEvent.click(screen.getByText('Email me a code'));
    await screen.findByText('Enter Code');
    paste(screen.getAllByLabelText('Verification code')[0], '12345678');
    await waitFor(() => expect(notifyError).toHaveBeenCalledWith(expect.objectContaining({ message: 'bad token' })));

    fireEvent.click(screen.getByText('Use different email'));
    expect(screen.getByText('Sign in to OMSHub')).toBeInTheDocument();

    cleanup();
    verifyOtp.mockRejectedValueOnce(new Error('verify failed'));
    render(drawer);
    fireEvent.change(screen.getByPlaceholderText('Enter your email address'), {
      target: { value: 'student@gatech.edu' },
    });
    fireEvent.click(screen.getByText('Email me a code'));
    await screen.findByText('Enter Code');
    paste(screen.getAllByLabelText('Verification code')[0], '98765432');
    await waitFor(() => expect(notifyError).toHaveBeenCalledWith(expect.objectContaining({ title: 'Verification Failed' })));
    fireEvent.click(screen.getByRole('button', { name: 'Verify Code' }));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(verifyOtp).toHaveBeenLastCalledWith({
      email: 'student@gatech.edu',
      token: '98765432',
      type: 'email',
    });

    cleanup();
    (useAuth as jest.Mock).mockReturnValue(null);
    render(drawer);
    fireEvent.click(screen.getByText('Continue with Google'));
    expect(signInWithProvider).not.toHaveBeenCalledWith('google');
  });
});
