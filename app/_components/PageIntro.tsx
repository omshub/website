import { Badge, Box, Container, Stack, Text, Title } from '@mantine/core';
import type { ReactNode } from 'react';
import { GT_COLORS } from '@/lib/theme';

interface PageIntroProps {
  badge: string;
  title: string;
  titleId?: string;
  description: string;
  children?: ReactNode;
}

export default function PageIntro({
  badge,
  title,
  titleId,
  description,
  children,
}: PageIntroProps) {
  return (
    <Box
      py='xl'
      className='border-0 border-b-[3px] border-solid border-(--mantine-color-techGold-5) bg-linear-135/srgb from-(--mantine-color-navy-5) to-[#001a30] print:border-0 print:bg-none print:py-2'
    >
      <Container size='lg'>
        <Stack align='center' gap='md' ta='center' mb={children ? 'xl' : 0}>
          <Badge
            size='lg'
            variant='gradient'
            gradient={{ from: GT_COLORS.techGold, to: GT_COLORS.buzzGold }}
            className='text-(color:--mantine-color-navy-5) print:hidden'
          >
            {badge}
          </Badge>
          <Title
            order={1}
            id={titleId}
            tabIndex={titleId ? -1 : undefined}
            c='white'
            fw={700}
            className='scroll-mt-24 text-balance print:text-black!'
          >
            {title}
          </Title>
          <Text
            c='white'
            size='lg'
            maw={600}
            className='text-pretty print:hidden'
          >
            {description}
          </Text>
        </Stack>
        {children}
      </Container>
    </Box>
  );
}
