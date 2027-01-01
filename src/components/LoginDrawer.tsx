'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Drawer,
  Stack,
  Button,
  Text,
  TextInput,
  Group,
  ThemeIcon,
  Box,
  Loader,
  PinInput,
  Divider,
} from '@mantine/core';
import {
  IconMail,
  IconBrandGoogle,
  IconBrandGithub,
  IconBook,
  IconArrowLeft,
  IconCheck,
} from '@tabler/icons-react';
import { useAuth } from '@/context/AuthContext';
import { getClient } from '@/lib/supabase/client';
import { GT_COLORS } from '@/lib/theme';

interface LoginDrawerProps {
  opened: boolean;
  onClose: () => void;
}

export const validateLoginEmail = (email: string): boolean => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

export const isCompleteOtpCode = (otpCode: string) => /^\d{8}$/.test(otpCode);

export const loginProviders: Array<{
  name: 'google' | 'github';
  displayName: string;
  icon: typeof IconBrandGoogle;
  className: string;
}> = [
  {
    name: 'google',
    displayName: 'Google',
    icon: IconBrandGoogle,
    className: 'border border-solid border-[#dadce0] bg-[#fff] text-[#1f1f1f]',
  },
  {
    name: 'github',
    displayName: 'GitHub',
    icon: IconBrandGithub,
    className: 'border-none bg-[#24292e] text-[#fff]',
  },
];

export const verifyEmailOtp = async (email: string, otpCode: string) => {
  const supabase = getClient();
  return supabase.auth.verifyOtp({
    email,
    token: otpCode,
    type: 'email',
  });
};

type Challenge = { email: string; code: string };
type Action = 'google' | 'github' | 'send' | 'verify';

export default function LoginDrawer({ opened, onClose }: LoginDrawerProps) {
  const [challenge, setChallenge] = useState<Challenge | null>(null);

  return opened ? (
    <LoginDialog
      challenge={challenge}
      setChallenge={setChallenge}
      onClose={onClose}
    />
  ) : null;
}

function LoginDialog({
  challenge,
  setChallenge,
  onClose,
}: {
  challenge: Challenge | null;
  setChallenge: (challenge: Challenge | null) => void;
  onClose: () => void;
}) {
  const auth = useAuth();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [resent, setResent] = useState(false);
  const [pending, setPending] = useState<Action | null>(null);
  const busy = useRef(false);
  const emailInput = useRef<HTMLInputElement>(null);
  const firstDigit = useRef<HTMLInputElement>(null);
  const isLoading = pending !== null;
  const enteringCode = Boolean(challenge);
  const previousStep = useRef(enteringCode);

  // Only the confirmed challenge survives dismissal. SDK requests cannot be cancelled.
  useEffect(
    () => () => {
      busy.current = false;
    },
    [],
  );

  useEffect(() => {
    if (
      !isLoading &&
      (error || resent || previousStep.current !== enteringCode)
    ) {
      (enteringCode ? firstDigit : emailInput).current?.focus();
    }
    previousStep.current = enteringCode;
  }, [isLoading, error, resent, enteringCode]);

  const dismiss = () => {
    busy.current = false;
    onClose();
  };

  const signIn = async (action: Action, code = challenge?.code ?? '') => {
    if (busy.current) return;
    const address = challenge?.email ?? email.trim();
    if (action === 'send' && !challenge && !validateLoginEmail(address)) {
      setError(
        address
          ? 'Please enter a valid email address'
          : 'Please enter your email address',
      );
      emailInput.current?.focus();
      return;
    }
    if (action === 'verify' && !isCompleteOtpCode(code)) {
      setError('Enter the 8-digit code from your email.');
      return;
    }
    if (!auth) {
      setError('Sign in is unavailable. Refresh the page and try again.');
      return;
    }

    busy.current = true;
    setPending(action);
    setError('');
    setResent(false);
    try {
      if (action === 'send') {
        const failure = await auth.signInWithEmailOtp(address);
        if (!busy.current) return;
        if (failure) {
          setError(failure);
        } else {
          setChallenge({ email: address, code: '' });
          setResent(Boolean(challenge));
          setEmail('');
        }
      } else if (action === 'verify') {
        const { error } = await verifyEmailOtp(address, code);
        if (!busy.current) return;
        if (error) {
          if (
            error.code === 'otp_expired' ||
            error.status === 400 ||
            error.status === 403
          ) {
            setChallenge({ email: address, code: '' });
          }
          setError(error.message);
        } else {
          setChallenge(null);
          dismiss();
        }
      } else {
        const failure = await auth.signInWithProvider(action);
        if (busy.current && failure) setError(failure);
      }
    } catch {
      if (busy.current) setError('Something went wrong. Please try again.');
    } finally {
      if (busy.current) {
        busy.current = false;
        setPending(null);
      }
    }
  };

  return (
    <Drawer
      opened
      onClose={dismiss}
      position='right'
      size={420}
      padding='xl'
      withCloseButton
      attributes={{
        header: { role: 'presentation' },
        content: {
          'aria-label': challenge ? 'Enter Code' : 'Sign in to OMSHub',
        },
      }}
      closeButtonProps={{ 'aria-label': 'Close sign in' }}
      classNames={{
        body: 'flex h-full flex-col',
        content: `flex flex-col overscroll-contain wrap-anywhere [--mantine-color-error:var(--stat-color-red)]
          [&_:focus-visible]:outline-3 [&_:focus-visible]:outline-solid [&_:focus-visible]:outline-offset-2
          [&_:focus-visible]:outline-[#006da8] dark:[&_:focus-visible]:outline-[#ffd676]
          [&_a]:text-[#005f91] dark:[&_a]:text-[#8fd5ff]`,
      }}
      withinPortal
      zIndex={1000}
      lockScroll
      closeOnClickOutside={false}
    >
      <Stack gap='lg' className='flex-1'>
        {/* Header with Logo */}
        <Box ta='center' pt='md'>
          <Group justify='center' gap='xs' mb='md'>
            <ThemeIcon
              size={44}
              radius='md'
              variant='gradient'
              gradient={{ from: GT_COLORS.techGold, to: GT_COLORS.buzzGold }}
            >
              <IconBook size={24} color={GT_COLORS.navy} />
            </ThemeIcon>
          </Group>
          <Text size='xl' fw={700}>
            {challenge ? 'Enter Code' : 'Sign in to OMSHub'}
          </Text>
          <Text size='sm' c='dimmed' mt={4}>
            {challenge
              ? `We sent a code to ${challenge.email}`
              : 'Access course reviews, submit your own, and track your progress'}
          </Text>
        </Box>

        {challenge ? (
          /* OTP Verification View */
          <form
            onSubmit={(e) => {
              e.preventDefault();
              e.stopPropagation();
              void signIn('verify');
            }}
          >
            <Stack gap='xl'>
              {/* Code Input Section */}
              <Stack gap='lg' align='center'>
                <PinInput
                  ref={firstDigit}
                  id='sign-in-code'
                  length={8}
                  ariaLabel='Verification code'
                  oneTimeCode
                  value={challenge.code}
                  onChange={(code) => {
                    if (busy.current) return;
                    setError('');
                    setResent(false);
                    setChallenge({ ...challenge, code });
                    if (isCompleteOtpCode(code)) void signIn('verify', code);
                  }}
                  size='md'
                  type='number'
                  placeholder=''
                  disabled={isLoading}
                  gap={4}
                  getInputProps={(index) => ({
                    'data-autofocus':
                      index === Math.min(challenge.code.length, 7) || undefined,
                    attributes: {
                      input: {
                        'aria-describedby': error
                          ? 'sign-in-code-error'
                          : undefined,
                      },
                    },
                  })}
                  classNames={{
                    root: 'w-[min(100%,22rem)]',
                    pinInput:
                      'h-11 min-w-0 flex-1 [&_input:focus-visible]:-outline-offset-2',
                    input: 'size-full rounded-lg text-[1.125rem] font-semibold',
                  }}
                />

                {error ? (
                  <Text
                    id='sign-in-code-error'
                    role='alert'
                    size='sm'
                    c='var(--mantine-color-error)'
                    ta='center'
                  >
                    {error}
                  </Text>
                ) : (
                  <Text role='status' size='sm' c='dimmed' ta='center'>
                    {resent ? 'New code sent. ' : ''}Enter the 8-digit code from
                    your email.
                    {/@(gatech\.edu|outlook\.com)$/i.test(challenge.email) && (
                      <>
                        {' '}
                        Check{' '}
                        <a
                          href='https://security.microsoft.com/quarantine'
                          target='_blank'
                          rel='noopener noreferrer'
                        >
                          Microsoft Quarantine
                        </a>{' '}
                        if it hasn’t arrived.
                      </>
                    )}
                  </Text>
                )}
              </Stack>

              {/* Verify Button */}
              <Button
                type='submit'
                fullWidth
                size='lg'
                loading={pending === 'verify'}
                disabled={isLoading || !isCompleteOtpCode(challenge.code)}
                leftSection={<IconCheck size={20} />}
                className='h-12 bg-(--mantine-color-techGold-5) text-(--mantine-color-navy-5) enabled:hover:bg-(--mantine-color-buzzGold-5) disabled:bg-(--mantine-color-gray-2) disabled:text-(--mantine-color-gray-5)'
              >
                Verify Code
              </Button>

              {/* Secondary Actions */}
              <Stack gap='xs'>
                <Group justify='center' gap='xs'>
                  <Text size='sm' c='dimmed'>
                    Didn't receive it?
                  </Text>
                  <Button
                    type='button'
                    variant='transparent'
                    className='font-semibold enabled:text-[#005f91] enabled:hover:underline dark:enabled:text-[#8fd5ff]'
                    size='compact-sm'
                    color='blue'
                    onClick={() => void signIn('send')}
                    loading={pending === 'send'}
                    disabled={isLoading}
                    p={0}
                  >
                    Resend code
                  </Button>
                </Group>

                <Button
                  type='button'
                  fullWidth
                  variant='subtle'
                  color='gray'
                  className='enabled:text-[#005f91] dark:enabled:text-[#8fd5ff]'
                  size='sm'
                  leftSection={<IconArrowLeft size={16} />}
                  onClick={() => {
                    setChallenge(null);
                    setError('');
                    setResent(false);
                  }}
                  disabled={isLoading}
                >
                  Use different email
                </Button>
              </Stack>
            </Stack>
          </form>
        ) : (
          /* Email Entry View */
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              e.stopPropagation();
              void signIn('send');
            }}
          >
            <Stack gap='xs'>
              <TextInput
                ref={emailInput}
                data-autofocus
                label='Email address'
                type='email'
                name='email'
                autoComplete='email'
                inputMode='email'
                spellCheck={false}
                placeholder='Enter your email address'
                leftSection={<IconMail size={18} />}
                value={email}
                onChange={(e) => {
                  setEmail(e.currentTarget.value);
                  setError('');
                }}
                error={error && <span role='alert'>{error}</span>}
                disabled={isLoading}
                size='md'
              />
              <Button
                type='submit'
                fullWidth
                size='md'
                disabled={isLoading}
                loading={pending === 'send'}
                className='bg-(--mantine-color-techGold-5) text-(--mantine-color-navy-5) enabled:hover:bg-(--mantine-color-buzzGold-5) disabled:opacity-60'
              >
                Email me a code
              </Button>
              <Text size='xs' c='dimmed' ta='center'>
                We'll email you a one-time code to sign in.
              </Text>
            </Stack>

            <Divider label='or continue with' labelPosition='center' />

            {/* Provider Buttons */}
            <Stack gap='sm'>
              {loginProviders.map((provider) => (
                <Button
                  key={provider.name}
                  type='button'
                  fullWidth
                  size='md'
                  onClick={() => void signIn(provider.name)}
                  disabled={isLoading}
                  leftSection={
                    pending === provider.name ? (
                      <Loader size={18} color='currentColor' />
                    ) : (
                      <provider.icon size={20} />
                    )
                  }
                  className={`${provider.className} enabled:hover:opacity-90 disabled:opacity-60`}
                >
                  Continue with {provider.displayName}
                </Button>
              ))}
            </Stack>
          </form>
        )}

        {/* Footer */}
        <Box mt='auto' pt='xl'>
          <Text size='xs' c='dimmed' ta='center'>
            By signing in, you agree to our Terms of Service and Privacy Policy
          </Text>
        </Box>
      </Stack>
    </Drawer>
  );
}
