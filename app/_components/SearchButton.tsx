'use client';

import { Box, Button, Kbd, Text } from '@mantine/core';
import { IconSearch } from '@tabler/icons-react';
import { spotlight } from '@mantine/spotlight';

export default function SearchButton() {
  return (
    <Box ta='center'>
      <Button
        size='lg'
        leftSection={<IconSearch size={18} />}
        onClick={() => spotlight.open()}
        radius='md'
        className='bg-(--mantine-color-techGold-5) text-(color:--mantine-color-navy-5) hover:bg-(--mantine-color-buzzGold-5)'
      >
        Search Courses
      </Button>
      <Text size='xs' c='white' mt='xs' className='opacity-70'>
        Press{' '}
        <Kbd
          size='xs'
          className='rounded border-0 bg-white/20 px-1.5 py-0.5 font-normal text-white'
        >
          Ctrl+K
        </Kbd>{' '}
        to search
      </Text>
    </Box>
  );
}
