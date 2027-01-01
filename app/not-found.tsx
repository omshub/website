'use client';

import SiteLink from '@/components/SiteLink';
import {
  Container,
  Title,
  Text,
  Button,
  Stack,
  Group,
  Center,
  Kbd,
  Box,
  Paper,
} from '@mantine/core';
import { IconHome, IconSearch, IconArrowLeft } from '@tabler/icons-react';
import { spotlight } from '@mantine/spotlight';
import { useRouter } from 'next/navigation';
import { studentResourceLinks } from '@/components/studentResourceLinks';

export default function NotFound() {
  const router = useRouter();

  return (
    <Center className='min-h-[calc(100vh-var(--site-header-height))] bg-linear-to-b/srgb from-(--mantine-color-dark-8) to-(--mantine-color-dark-9)'>
      <Container size='sm' py='xl'>
        <Paper
          p='xl'
          radius='lg'
          className='border border-solid border-white/10 bg-white/3 backdrop-blur-[10px]'
        >
          <Stack align='center' gap='lg'>
            {/* 404 Display */}
            <Box ta='center'>
              <Text
                fw={900}
                className='bg-linear-135/srgb from-(--mantine-color-techGold-5) via-[#E5A823] to-(--mantine-color-techGold-5) bg-clip-text text-[8rem] leading-none text-transparent'
              >
                404
              </Text>
              <Title order={2} c='white' mt='xs'>
                Page Not Found
              </Title>
            </Box>

            {/* Message */}
            <Text c='dimmed' ta='center' maw={400}>
              Looks like this page got lost on the way to class. The page you're
              looking for doesn't exist or has been moved.
            </Text>

            {/* Search Suggestion */}
            <Paper
              p='md'
              radius='md'
              withBorder
              className='border-(--mantine-color-yellow-6) bg-(--mantine-color-techGold-5)/10'
            >
              <Group gap='sm'>
                <IconSearch size={20} color='var(--mantine-color-yellow-5)' />
                <Text size='sm' c='white'>
                  Try searching for a course using{' '}
                  <Kbd
                    size='xs'
                    className='rounded border-0 bg-white/10 px-1.5 py-0.5 font-normal text-white'
                  >
                    Ctrl+K
                  </Kbd>
                </Text>
              </Group>
            </Paper>

            {/* Action Buttons */}
            <Group gap='md' mt='md'>
              <Button
                variant='outline'
                color='gray'
                leftSection={<IconArrowLeft size={16} />}
                onClick={() => router.back()}
              >
                Go Back
              </Button>
              <Button
                variant='gradient'
                gradient={{ from: 'yellow', to: 'orange', deg: 90 }}
                leftSection={<IconHome size={16} />}
                component={SiteLink}
                href='/'
              >
                Back to Home
              </Button>
            </Group>

            {/* Quick Links */}
            <Stack gap='xs' align='center' mt='lg'>
              <Text size='xs' c='dimmed'>
                Popular pages:
              </Text>
              <Group gap='xs'>
                <Button
                  variant='subtle'
                  color='gray'
                  size='xs'
                  component={SiteLink}
                  href='/schedule'
                >
                  Course Schedule
                </Button>
                {studentResourceLinks.map(({ label, href }) => (
                  <Button
                    key={href}
                    variant='subtle'
                    color='gray'
                    size='xs'
                    component={SiteLink}
                    href={href}
                  >
                    {label}
                  </Button>
                ))}
                <Button
                  variant='subtle'
                  color='gray'
                  size='xs'
                  onClick={() => spotlight.open()}
                >
                  Search Courses
                </Button>
              </Group>
            </Stack>
          </Stack>
        </Paper>
      </Container>
    </Center>
  );
}
