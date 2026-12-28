import { Box } from '@mantine/core';
import { IconSearch } from '@tabler/icons-react';

export const SearchButtonStory = () => {
  return (
    <Box ta='center'>
      <button
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '8px',
          padding: '12px 24px',
          fontSize: '16px',
          fontWeight: 600,
          backgroundColor: '#B3A369', // GT Tech Gold
          color: '#003057', // GT Navy
          border: 'none',
          borderRadius: '8px',
          cursor: 'pointer',
        }}
        onClick={() => alert('Spotlight would open here')}
      >
        <IconSearch size={18} />
        Search Courses
      </button>
      <p
        style={{
          fontSize: '12px',
          color: 'white',
          marginTop: '8px',
          opacity: 0.7,
        }}
      >
        Press{' '}
        <kbd
          style={{
            background: 'rgba(255,255,255,0.2)',
            padding: '2px 6px',
            borderRadius: 4,
          }}
        >
          Ctrl+K
        </kbd>{' '}
        to search
      </p>
    </Box>
  );
};
