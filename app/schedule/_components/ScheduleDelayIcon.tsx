import { ActionIcon, Anchor, HoverCard, Text } from '@mantine/core';
import { IconAlertTriangle } from '@tabler/icons-react';

export default function ScheduleDelayIcon() {
  return (
    <HoverCard
      withArrow
      interactive
      withinPortal={false}
      events={{ touch: true }}
      width={270}
      shadow='sm'
    >
      <HoverCard.Target>
        <ActionIcon
          aria-label='Schedule updates delayed'
          variant='transparent'
          c='light-dark(var(--mantine-color-orange-9), var(--mantine-color-yellow-4))'
          ml={-5}
          my={-3}
        >
          <IconAlertTriangle size={18} aria-hidden />
        </ActionIcon>
      </HoverCard.Target>
      <HoverCard.Dropdown>
        <Text size='sm' fw={600}>
          Updates are delayed.
        </Text>
        <Anchor
          size='sm'
          underline='always'
          href='https://oscar.gatech.edu/'
          target='_blank'
          rel='noopener noreferrer'
        >
          Check seats and waitlists in OSCAR
        </Anchor>
      </HoverCard.Dropdown>
    </HoverCard>
  );
}
