import { Container, Title, Text, Stack, Box, Badge } from '@mantine/core';
import { getCoursesDataStatic, getCourseStats } from '@/lib/staticData';
import { buildPageMetadata } from '@/lib/siteMetadata';
import { mapDynamicCoursesDataToCourses } from '@/lib/utilities';
import { getCourseTableRows } from '../_components/courseTableRows';
import BrowserCourseList from '../_components/BrowserCourseList';
import CoursesTable from '../_components/CoursesTable';
import { GT_COLORS } from '@/lib/theme';

export const metadata = buildPageMetadata({
  title: 'All Courses',
  description:
    'Browse the Georgia Tech OMS course catalog with student review counts, ratings, difficulty, and weekly workload.',
  path: '/course',
});

async function courseTable() {
  if (process.env.browserCourseData === 'true') return <BrowserCourseList />;
  const [coursesDataDynamic, coursesDataStatic] = await Promise.all([
    getCourseStats(),
    getCoursesDataStatic(),
  ]);
  const coursesData = mapDynamicCoursesDataToCourses(
    coursesDataDynamic,
    coursesDataStatic
  );
  return <CoursesTable rows={getCourseTableRows(coursesData)} />;
}

export default async function CoursesPage() {
  return (
    <Box>
      {/* Hero Section */}
      <Box
        py="xl"
        style={{
          background: `linear-gradient(135deg, ${GT_COLORS.navy} 0%, #001a30 100%)`,
          borderBottom: `3px solid ${GT_COLORS.techGold}`,
        }}
      >
        <Container size="lg">
          <Stack align="center" gap="md">
            <Badge
              size="lg"
              variant="gradient"
              gradient={{ from: GT_COLORS.techGold, to: GT_COLORS.buzzGold }}
            >
              Course Catalog
            </Badge>
            <Title order={1} c="white" ta="center" fw={700}>
              All Courses
            </Title>
            <Text c="white" ta="center" size="lg" style={{ opacity: 0.9 }} maw={600}>
              Browse all Georgia Tech OMS courses. View reviews, ratings, difficulty scores, and workload information.
            </Text>
          </Stack>
        </Container>
      </Box>

      {await courseTable()}
    </Box>
  );
}
