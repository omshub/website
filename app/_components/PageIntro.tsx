import { Badge, Box, Container, Stack, Text, Title } from '@mantine/core';
import type { ReactNode } from 'react';
import { GT_COLORS } from '@/lib/theme';

interface PageIntroProps {
  badge: string;
  title: string;
  description: string;
  children?: ReactNode;
}

export default function PageIntro({
  badge,
  title,
  description,
  children,
}: PageIntroProps) {
  return (
    <Box
      py='xl'
      className='border-0 border-b-[3px] border-solid border-(--mantine-color-techGold-5) bg-linear-135/srgb from-(--mantine-color-navy-5) to-[#001a30]'
    >
      <Container size='lg'>
        <Stack align='center' gap='md' ta='center' mb={children ? 'xl' : 0}>
          <Badge
            size='lg'
            variant='gradient'
            gradient={{ from: GT_COLORS.techGold, to: GT_COLORS.buzzGold }}
            className='text-(color:--mantine-color-navy-5)'
          >
            {badge}
          </Badge>
          <Title order={1} c='white' fw={700} className='text-balance'>
            {title}
          </Title>
          <Text c='white' size='lg' maw={600} className='text-pretty'>
            {description}
          </Text>
        </Stack>
        {children}
      </Container>
    </Box>
  );
}
