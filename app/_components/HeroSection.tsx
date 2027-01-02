import Image from 'next/image';
import {
  Container,
  Badge,
  Text,
  Box,
  Stack,
  SimpleGrid,
  Title,
} from '@mantine/core';
import { IconBook, IconMessageCircle, IconMoodSad } from '@tabler/icons-react';
import SearchButton from './SearchButton';
import HeroStat from './HeroStat';

interface HeroStats {
  totalCourses: number;
  totalReviews: number;
  hoursSuffered: number;
}

interface HeroSectionProps {
  stats: HeroStats;
}

export default function HeroSection({ stats }: HeroSectionProps) {
  return (
    <Box className='relative min-h-[420px] overflow-hidden'>
      {/* Hero Background Image - optimized for LCP */}
      <Image
        src='/gt_quad.webp'
        alt='Georgia Tech campus quad'
        fill
        priority
        sizes='100vw'
        className='object-cover object-[center_25%]'
      />

      <div className='absolute inset-0 z-1 bg-(--mantine-color-navy-5) opacity-85' />

      <Container size='xl' h='100%' className='relative z-2' py='xl'>
        <Stack h='100%' justify='center' gap='lg'>
          {/* Title Section */}
          <Box ta='center'>
            <Badge
              size='lg'
              variant='filled'
              className='bg-(--mantine-color-techGold-5) text-(color:--mantine-color-navy-5)'
              mb='sm'
            >
              Georgia Tech OMS Programs
            </Badge>
            <Title
              order={1}
              c='white'
              fw={700}
              mb='sm'
              className='text-[clamp(1.75rem,5vw,2.75rem)]'
            >
              Course Reviews &amp; Ratings
            </Title>
            <Text
              c='white'
              size='md'
              className='opacity-90'
              maw={600}
              mx='auto'
              px='md'
            >
              Community-driven reviews to help you make informed decisions about
              your Online Master's courses
            </Text>
          </Box>

          {/* Stats Row */}
          <SimpleGrid
            cols={{ base: 1, sm: 3 }}
            spacing='md'
            maw={700}
            mx='auto'
            w='100%'
          >
            <HeroStat
              compact
              icon={<IconBook size={20} />}
              value={stats.totalCourses}
              label='Courses'
            />
            <HeroStat
              compact
              icon={<IconMessageCircle size={20} />}
              value={stats.totalReviews}
              label='Reviews'
            />
            <HeroStat
              compact
              icon={<IconMoodSad size={20} />}
              value={stats.hoursSuffered}
              label='Hours Suffered'
            />
          </SimpleGrid>

          {/* Search Button - Client Component */}
          <SearchButton />
        </Stack>
      </Container>
    </Box>
  );
}
