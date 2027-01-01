import { MantineProvider } from '@mantine/core';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import type { ReactNode } from 'react';
import { loadUtilities } from '@/lib/testUtilities';
import LoginDrawer from '@/components/LoginDrawer';
import Providers from '@/components/providers/Providers';

const signInWithOtp = jest.fn();
const signInWithOAuth = jest.fn();
const verifyOtp = jest.fn();
const signOut = jest.fn();
let authEvent: (
  event: string,
  session: { user: { id: string } } | null,
) => void;

jest.mock('next/navigation', () => ({
  usePathname: () => '/',
  useRouter: () => ({ push: jest.fn() }),
}));
jest.mock('@/components/Footer', () => () => null);
jest.mock('@/components/AutoBreadcrumbs', () => () => null);
jest.mock('@/components/SpotlightSearch', () => () => null);
jest.mock('@/components/providers/MantineProvider', () => ({
  default: ({ children }: { children: ReactNode }) => (
    <MantineProvider env='test'>{children}</MantineProvider>
  ),
  __esModule: true,
}));
jest.mock('@/utils/notifications', () => ({ notifySuccess: jest.fn() }));
jest.mock('@/lib/supabase/client', () => ({
  hasSupabaseBrowserConfig: () => true,
  SUPABASE_RESTRICTED_EVENT: 'restricted',
  getClient: () => ({
    auth: {
      signInWithOtp,
      signInWithOAuth,
      verifyOtp,
      signOut,
      getSession: async () => ({ data: { session: null }, error: null }),
      onAuthStateChange: (callback: typeof authEvent) => {
        authEvent = callback;
        return { data: { subscription: { unsubscribe: jest.fn() } } };
      },
    },
  }),
}));

const button = (name: string) => screen.getByRole('button', { name });
const digits = () => screen.getAllByLabelText('Verification code');
const emailField = () => screen.getByLabelText('Email address');
const close = () => fireEvent.click(button('Close sign in'));

async function open() {
  const trigger = await screen.findByRole('button', { name: 'Sign In' });
  trigger.focus();
  fireEvent.click(trigger);
  await screen.findByRole('dialog');
  return trigger;
}

function send(email: string) {
  fireEvent.change(emailField(), { target: { value: email } });
  fireEvent.click(button('Email me a code'));
}

async function requestCode(email = 'student@gatech.edu') {
  send(email);
  return screen.findAllByLabelText('Verification code');
}

function paste(input: HTMLElement, code: string) {
  fireEvent.paste(input, { clipboardData: { getData: () => code } });
}

beforeEach(() => {
  jest.resetAllMocks();
  sessionStorage.clear();
  localStorage.clear();
  signInWithOtp.mockResolvedValue({ error: null });
  signInWithOAuth.mockResolvedValue({ error: null });
  verifyOtp.mockResolvedValue({ error: null });
});

describe('Sign in through the site header', () => {
  const originalObserver = global.ResizeObserver;
  const observers = new Map<Element, () => void>();
  beforeAll(() => {
    global.ResizeObserver = class {
      constructor(private readonly callback: ResizeObserverCallback) {}
      observe(target: Element) {
        observers.set(target, () => this.callback([], this));
      }
      unobserve(target: Element) {
        observers.delete(target);
      }
      disconnect() {
        observers.clear();
      }
    };
  });
  afterAll(() => {
    global.ResizeObserver = originalObserver;
  });

  beforeEach(async () => {
    render(<Providers>{null}</Providers>);
    await open();
  });

  it('returns to the menu if the desktop sign-in button is no longer focusable', async () => {
    const dialog = screen.getByRole('dialog');
    const notifyRemoval = observers.get(dialog);
    const signIn = screen.getByRole('button', {
      name: 'Sign In',
      hidden: true,
    });
    signIn.setAttribute('disabled', '');
    close();
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    act(() => notifyRemoval?.());
    expect(button('Open navigation menu')).toHaveFocus();
  });

  it('validates email and submits only the complete eight-digit code', async () => {
    fireEvent.click(button('Email me a code'));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Please enter your email address',
    );
    send('bad');
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Please enter a valid email address',
    );
    expect(emailField()).toHaveAccessibleDescription(
      'Please enter a valid email address',
    );
    expect(signInWithOtp).not.toHaveBeenCalled();

    const inputs = await requestCode();
    expect(inputs[0]).toHaveFocus();
    expect(screen.getAllByRole('banner')).toHaveLength(1);
    expect(signInWithOtp).toHaveBeenCalledWith({ email: 'student@gatech.edu' });
    const verify = button('Verify Code');
    const form = verify.closest('form');
    if (!form) throw new Error('Missing verification form');
    fireEvent.submit(form);
    expect(screen.getByRole('alert')).toHaveTextContent('8-digit code');
    for (const [index, digit] of Array.from('1234567').entries()) {
      fireEvent.change(inputs[index], { target: { value: digit } });
    }
    expect(inputs[0]).not.toHaveAccessibleDescription(/8-digit code/);
    expect(verifyOtp).not.toHaveBeenCalled();
    expect(verify).toBeDisabled();
    fireEvent.change(inputs[7], { target: { value: '8' } });
    expect(verifyOtp).toHaveBeenCalledWith({
      email: 'student@gatech.edu',
      token: '12345678',
      type: 'email',
    });
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(verifyOtp).toHaveBeenCalledTimes(1);
    await open();
    expect(emailField()).toHaveValue('');
  });

  it('resumes a partial paste after Escape and close, then forgets it on change of email', async () => {
    const [first] = await requestCode();
    paste(first, '0123');
    fireEvent.keyDown(first, { key: 'Escape' });
    await waitFor(() => expect(button('Sign In')).toHaveFocus());
    expect(
      screen.queryByLabelText('Verification code'),
    ).not.toBeInTheDocument();
    await open();
    expect(digits()[0]).toHaveValue('0');
    expect(digits()[3]).toHaveValue('3');
    await waitFor(() => expect(digits()[4]).toHaveFocus());
    close();
    await waitFor(() => expect(button('Sign In')).toHaveFocus());
    await open();
    expect(digits()[3]).toHaveValue('3');
    expect(signInWithOtp).toHaveBeenCalledTimes(1);
    expect(verifyOtp).not.toHaveBeenCalled();
    expect(
      JSON.stringify([sessionStorage, localStorage, window.location.href]),
    ).not.toMatch(/0123|student@gatech/);
    fireEvent.click(button('Use different email'));
    expect(emailField()).toHaveValue('');
    expect(emailField()).toHaveFocus();
    const [fresh] = await requestCode('other@example.org');
    expect(fresh).toHaveValue('');
    paste(fresh, '0123 4567');
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(verifyOtp).toHaveBeenCalledWith({
      email: 'other@example.org',
      token: '01234567',
      type: 'email',
    });
  });

  it('verifies autofill once even if submitted again while busy', async () => {
    const pending = Promise.withResolvers<{ error: null }>();
    verifyOtp.mockReturnValueOnce(pending.promise);
    const [first] = await requestCode();
    fireEvent.change(first, { target: { value: '01234567' } });
    expect(verifyOtp).toHaveBeenCalledWith({
      email: 'student@gatech.edu',
      token: '01234567',
      type: 'email',
    });
    const verify = button('Verify Code');
    expect(verify).toBeDisabled();
    expect(first).toBeDisabled();
    const form = verify.closest('form');
    if (!form) throw new Error('Missing verification form');
    fireEvent.submit(form);
    expect(verifyOtp).toHaveBeenCalledTimes(1);
    await act(async () => pending.resolve({ error: null }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('clears a rejected code and verifies a fresh paste immediately', async () => {
    verifyOtp.mockResolvedValueOnce({
      error: { code: 'otp_expired', message: 'Expired' },
    });
    const [first] = await requestCode();
    paste(first, '12345678');
    expect(await screen.findByRole('alert')).toHaveTextContent('Expired');
    for (const digit of digits()) {
      expect(digit).toHaveAccessibleDescription('Expired');
    }
    expect(first).toHaveValue('');
    expect(first).toHaveFocus();
    paste(first, '87654321');
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(verifyOtp).toHaveBeenCalledTimes(2);
    expect(verifyOtp).toHaveBeenLastCalledWith({
      email: 'student@gatech.edu',
      token: '87654321',
      type: 'email',
    });
  });

  it('keeps the same code available for manual retry after a network failure', async () => {
    verifyOtp.mockRejectedValueOnce(new Error('offline'));
    const [first] = await requestCode();
    paste(first, '98765432');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Please try again',
    );
    fireEvent.click(button('Verify Code'));
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(verifyOtp).toHaveBeenCalledTimes(2);
    expect(verifyOtp).toHaveBeenLastCalledWith({
      email: 'student@gatech.edu',
      token: '98765432',
      type: 'email',
    });
  });

  it('retains partial input on failed resend and clears it when a replacement is sent', async () => {
    const [first] = await requestCode();
    paste(first, '0123');
    signInWithOtp.mockResolvedValueOnce({
      error: { message: 'Wait before requesting another code.' },
    });
    fireEvent.click(button('Resend code'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Wait before');
    expect(first).toHaveValue('0');
    fireEvent.click(button('Resend code'));
    await screen.findByText(/New code sent/);
    expect(first).toHaveValue('');
    expect(signInWithOtp).toHaveBeenLastCalledWith({
      email: 'student@gatech.edu',
    });
    expect(verifyOtp).not.toHaveBeenCalled();
  });

  it.each(['success', 'error', 'throw'])(
    'ignores late verification %s during a new challenge',
    async (outcome) => {
      const old = Promise.withResolvers<unknown>();
      const current = Promise.withResolvers<unknown>();
      verifyOtp
        .mockReturnValueOnce(old.promise)
        .mockReturnValueOnce(current.promise);
      const [first] = await requestCode();
      paste(first, '12345678');
      close();
      await open();
      fireEvent.click(button('Use different email'));
      const [fresh] = await requestCode('other@example.org');
      paste(fresh, '87654321');
      await act(async () => {
        if (outcome === 'throw') old.reject(new Error('offline'));
        else
          old.resolve({
            error: outcome === 'success' ? null : { message: 'Old error' },
          });
      });
      expect(screen.getByText(/other@example.org/)).toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(fresh).toBeDisabled();
      expect(verifyOtp).toHaveBeenCalledTimes(2);
      await act(async () =>
        current.resolve({
          error: { message: 'Current error', code: 'otp_expired' },
        }),
      );
      expect(screen.getByRole('alert')).toHaveTextContent('Current error');
      expect(fresh).toBeEnabled();
    },
  );

  it('ignores an earlier send and provider error after dismissal', async () => {
    const sendResult = Promise.withResolvers<unknown>();
    const provider = Promise.withResolvers<unknown>();
    signInWithOtp.mockReturnValueOnce(sendResult.promise);
    signInWithOAuth.mockReturnValueOnce(provider.promise);
    send('old@example.org');
    close();
    await open();
    fireEvent.click(button('Continue with Google'));
    expect(signInWithOAuth).toHaveBeenCalledWith(
      expect.objectContaining({ provider: 'google' }),
    );
    close();
    await open();
    const [first] = await requestCode();
    paste(first, '123');
    await act(async () => {
      sendResult.resolve({ error: null });
      provider.resolve({ error: { message: 'Old provider failure' } });
    });
    expect(first).toHaveValue('1');
    expect(screen.getByText(/student@gatech.edu/)).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('keeps email and provider failures visible for retry', async () => {
    signInWithOtp.mockRejectedValueOnce(new Error('offline'));
    signInWithOAuth.mockResolvedValueOnce({
      error: { message: 'Could not reach GitHub' },
    });
    send('student@gatech.edu');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Please try again',
    );
    fireEvent.click(button('Continue with GitHub'));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not reach GitHub',
    );
    expect(emailField()).toBeEnabled();
  });

  it('forgets a dismissed challenge on sign out or an account change', async () => {
    const [first] = await requestCode();
    paste(first, '123');
    close();
    act(() => authEvent('SIGNED_OUT', null));
    await open();
    expect(emailField()).toHaveValue('');
    await requestCode();
    act(() => authEvent('SIGNED_IN', { user: { id: 'another-account' } }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    act(() => authEvent('SIGNED_OUT', null));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await open();
    expect(emailField()).toHaveValue('');
  });
});

it('explains unavailable authentication without sending a request', async () => {
  render(
    <MantineProvider env='test'>
      <LoginDrawer opened onClose={jest.fn()} />
    </MantineProvider>,
  );
  send('student@gatech.edu');
  expect(screen.getByRole('alert')).toHaveTextContent('unavailable');
  fireEvent.click(button('Continue with Google'));
  expect(signInWithOAuth).not.toHaveBeenCalled();
  expect(signInWithOtp).not.toHaveBeenCalled();
});

describe('Sign-in provider colors', () => {
  beforeAll(async () => {
    await loadUtilities();
  });

  it('shows Google and GitHub with their respective backgrounds and text', () => {
    render(
      <MantineProvider env='test'>
        <LoginDrawer opened onClose={jest.fn()} />
      </MantineProvider>,
    );
    expect(button('Continue with Google')).toHaveStyle({
      backgroundColor: '#ffffff',
      color: '#1f1f1f',
    });
    expect(button('Continue with GitHub')).toHaveStyle({
      backgroundColor: '#24292e',
      color: '#ffffff',
    });
  });
});
