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
import styles from './LoginDrawer.module.css';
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
  color: string;
  bg: string;
  textColor: string;
}> = [
  {
    name: 'google',
    displayName: 'Google',
    icon: IconBrandGoogle,
    color: '#4285F4',
    bg: '#ffffff',
    textColor: '#1f1f1f',
  },
  {
    name: 'github',
    displayName: 'GitHub',
    icon: IconBrandGithub,
    color: '#ffffff',
    bg: '#24292e',
    textColor: '#ffffff',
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
      classNames={{ content: styles.dialog }}
      withinPortal
      zIndex={1000}
      lockScroll
      closeOnClickOutside={false}
      styles={{
        body: {
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
        },
        content: {
          display: 'flex',
          flexDirection: 'column',
        },
      }}
    >
      <Stack gap='lg' style={{ flex: 1 }}>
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
                    root: styles.pin,
                    pinInput: styles.digit,
                    input: styles.input,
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
                styles={{
                  root: {
                    backgroundColor: GT_COLORS.techGold,
                    color: GT_COLORS.navy,
                    height: 48,
                    '&:hover': {
                      backgroundColor: GT_COLORS.buzzGold,
                    },
                    '&:disabled': {
                      backgroundColor: 'var(--mantine-color-gray-2)',
                      color: 'var(--mantine-color-gray-5)',
                    },
                  },
                }}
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
                    className={styles.codeAction}
                    size='compact-sm'
                    color='blue'
                    onClick={() => void signIn('send')}
                    loading={pending === 'send'}
                    disabled={isLoading}
                    p={0}
                    styles={{
                      root: {
                        fontWeight: 600,
                        '&:hover': {
                          textDecoration: 'underline',
                        },
                      },
                    }}
                  >
                    Resend code
                  </Button>
                </Group>

                <Button
                  type='button'
                  fullWidth
                  variant='subtle'
                  color='gray'
                  className={styles.codeAction}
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
                styles={{
                  root: {
                    backgroundColor: GT_COLORS.techGold,
                    color: GT_COLORS.navy,
                    '&:hover': {
                      backgroundColor: GT_COLORS.buzzGold,
                    },
                    '&:disabled': {
                      backgroundColor: GT_COLORS.techGold,
                      opacity: 0.6,
                    },
                  },
                }}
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
                      <Loader size={18} color={provider.textColor} />
                    ) : (
                      <provider.icon size={20} />
                    )
                  }
                  styles={{
                    root: {
                      backgroundColor: provider.bg,
                      color: provider.textColor,
                      border:
                        provider.name === 'google'
                          ? '1px solid #dadce0'
                          : 'none',
                      '&:hover': {
                        backgroundColor: provider.bg,
                        opacity: 0.9,
                      },
                      '&:disabled': {
                        backgroundColor: provider.bg,
                        opacity: 0.6,
                      },
                    },
                  }}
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
