import type { Decorator } from '@storybook/react';
import SpotlightSearch from '@/components/SpotlightSearch';
import { searchCourses } from './courses';

export const withSearch: Decorator = (Story) => (
  <>
    <Story />
    <SpotlightSearch courses={searchCourses} />
  </>
);
