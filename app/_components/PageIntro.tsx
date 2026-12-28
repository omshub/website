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
      style={{
        background: `linear-gradient(135deg, ${GT_COLORS.navy} 0%, #001a30 100%)`,
        borderBottom: `3px solid ${GT_COLORS.techGold}`,
      }}
    >
      <Container size='lg'>
        <Stack align='center' gap='md' ta='center' mb={children ? 'xl' : 0}>
          <Badge
            size='lg'
            variant='gradient'
            gradient={{ from: GT_COLORS.techGold, to: GT_COLORS.buzzGold }}
            style={{ color: GT_COLORS.navy }}
          >
            {badge}
          </Badge>
          <Title order={1} c='white' fw={700} style={{ textWrap: 'balance' }}>
            {title}
          </Title>
          <Text c='white' size='lg' maw={600} style={{ textWrap: 'pretty' }}>
            {description}
          </Text>
        </Stack>
        {children}
      </Container>
    </Box>
  );
}
