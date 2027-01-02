'use client';

import {
  Container,
  Title,
  Text,
  Button,
  Stack,
  Box,
  Group,
} from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { IconSearch } from '@tabler/icons-react';
import { spotlight } from '@mantine/spotlight';

const DEFAULT_IMAGE = '/static/omshub-static.jpg';

interface HeroStat {
  icon: React.ReactNode;
  value: string | number;
  label: string;
}

interface HeroProps {
  title: string;
  subtitle: string;
  showSearch?: boolean;
  backgroundImage?: string;
  stats?: HeroStat[];
}

export function Hero({
  title,
  subtitle,
  showSearch = false,
  backgroundImage = DEFAULT_IMAGE,
  stats,
}: HeroProps) {
  const isMobileQuery = useMediaQuery('(max-width: 768px)');
  // Default to mobile-first to ensure full viewport on initial render
  const isMobile = isMobileQuery ?? true;

  return (
    <Box
      component='section'
      aria-label='Page header'
      className='relative flex min-h-dvh items-center overflow-hidden bg-(--mantine-color-navy-5) text-white min-[769px]:min-h-[280px] min-[769px]:items-stretch min-[769px]:py-[60px]'
    >
      {/* Background Image */}
      <Box
        className='absolute inset-0 z-0 bg-cover bg-center'
        style={{ backgroundImage: `url(${backgroundImage})` }}
      />

      <Box className='absolute inset-0 z-1 bg-(--mantine-color-navy-5)/75 min-[769px]:bg-transparent min-[769px]:bg-linear-to-r/srgb min-[769px]:from-(--mantine-color-navy-5)/85 min-[769px]:via-(--mantine-color-navy-5)/70 min-[769px]:to-(--mantine-color-navy-5)/50' />

      {/* Content */}
      <Container size='lg' className='relative z-2 w-full'>
        <Stack align={isMobile ? 'center' : 'flex-start'} gap='md'>
          <Title
            order={1}
            size='h1'
            fw={700}
            ta={isMobile ? 'center' : 'left'}
            className='text-[clamp(1.5rem,6vw,2rem)] min-[769px]:text-[clamp(1.75rem,4vw,2.5rem)]'
          >
            {title}
          </Title>
          <Text
            size={isMobile ? 'md' : 'lg'}
            maw={600}
            ta={isMobile ? 'center' : 'left'}
            className='leading-[1.6] opacity-90'
          >
            {subtitle}
          </Text>
          {/* Desktop: Two columns - Search button left, Stats right */}
          {/* Mobile: Stacked - Search button, then Stats below */}
          {(showSearch || (stats && stats.length > 0)) && (
            <Group
              mt='md'
              gap='xl'
              justify={isMobile ? 'center' : 'space-between'}
              align='center'
              w='100%'
              wrap={isMobile ? 'wrap' : 'nowrap'}
              className='flex-col min-[769px]:flex-row'
            >
              {showSearch && (
                <Button
                  size={isMobile ? 'xl' : 'lg'}
                  variant='white'
                  color='dark'
                  leftSection={<IconSearch size={isMobile ? 24 : 20} />}
                  onClick={spotlight.open}
                  fullWidth={isMobile}
                  maw={isMobile ? 300 : undefined}
                >
                  Search Courses
                </Button>
              )}
              {stats && stats.length > 0 && (
                <Group
                  gap={isMobile ? 'md' : 'xl'}
                  justify='center'
                  wrap='nowrap'
                >
                  {stats.map((stat, index) => (
                    <Box
                      key={index}
                      ta='center'
                      className='min-w-20 min-[769px]:min-w-25'
                    >
                      <Box className='mb-1 flex justify-center opacity-90'>
                        {stat.icon}
                      </Box>
                      <Text size={isMobile ? 'lg' : 'xl'} fw={700} lh={1}>
                        {stat.value}
                      </Text>
                      <Text size='xs' className='opacity-80' mt={2}>
                        {stat.label}
                      </Text>
                    </Box>
                  ))}
                </Group>
              )}
            </Group>
          )}
        </Stack>
      </Container>
    </Box>
  );
}
