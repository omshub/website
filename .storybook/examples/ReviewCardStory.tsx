import type { TRatingScale, TSemesterId } from '@/lib/types';
import {
  Box,
  Card,
  Badge,
  Divider,
  Group,
  ActionIcon,
  Spoiler,
  Stack,
  Tooltip,
  Text,
} from '@mantine/core';
import {
  IconCamera,
  IconAlertCircle,
  IconEdit,
  IconTrash,
} from '@tabler/icons-react';
import Markdown from 'react-markdown';

interface ReviewCardStoryProps {
  reviewId: string;
  courseId: string;
  courseName: string;
  body: string;
  overall: TRatingScale;
  difficulty: TRatingScale;
  workload: number;
  semesterId: TSemesterId;
  year: number;
  created: number;
  isLegacy?: boolean;
  isGTVerifiedReviewer?: boolean;
  isOwner?: boolean;
}

const mapSemesterIdToName: Record<string, string> = {
  sp: 'Spring',
  sm: 'Summer',
  fa: 'Fall',
};

const mapDifficulty: Record<number, string> = {
  1: 'Very Easy',
  2: 'Easy',
  3: 'Medium',
  4: 'Hard',
  5: 'Very Hard',
};

const mapOverall: Record<number, string> = {
  1: 'Poor',
  2: 'Fair',
  3: 'Good',
  4: 'Great',
  5: 'Excellent',
};

const mapRatingToColor = (rating: number): string => {
  if (rating >= 4) return '#22c55e';
  if (rating >= 3) return '#eab308';
  return '#ef4444';
};

const mapRatingToColorInverted = (rating: number): string => {
  if (rating <= 2) return '#22c55e';
  if (rating <= 3) return '#eab308';
  return '#ef4444';
};

const techGold = '#b3a369';

export const ReviewCardStory = ({
  courseId,
  courseName,
  body,
  overall,
  difficulty,
  workload,
  semesterId,
  year,
  created,
  isLegacy = false,
  isGTVerifiedReviewer = false,
  isOwner = false,
}: ReviewCardStoryProps) => {
  const createdDate = new Date(created);
  const timestamp = `${createdDate.getUTCMonth() + 1}/${createdDate.getUTCDate()}/${createdDate.getUTCFullYear()}`;

  return (
    <Card padding='lg' radius='md' shadow='sm' withBorder>
      <Group justify='space-between' mb='sm' wrap='wrap'>
        <Group gap='xs'>
          <Badge size='md' variant='filled' color='navyBlue'>
            {mapSemesterIdToName[semesterId]} {year}
          </Badge>
          {isGTVerifiedReviewer && (
            <Badge
              size='sm'
              variant='light'
              color='yellow'
              style={{ color: techGold }}
            >
              Verified GT
            </Badge>
          )}
          {isLegacy && (
            <Badge
              size='sm'
              variant='outline'
              color='yellow'
              leftSection={<IconAlertCircle size={12} />}
            >
              Legacy
            </Badge>
          )}
        </Group>
        <Text size='xs' c='dimmed'>
          {timestamp}
        </Text>
      </Group>

      <Stack gap={4} mb='sm'>
        <Text size='sm' fw={600}>
          {courseId}: {courseName}
        </Text>
      </Stack>

      <Group gap='xs' mb='md' wrap='wrap'>
        <Badge variant='light' color='gray' size='sm'>
          {workload} hrs/wk
        </Badge>
        <Badge
          variant='light'
          size='sm'
          style={{
            backgroundColor: `${mapRatingToColorInverted(difficulty)}20`,
            color: mapRatingToColorInverted(difficulty),
          }}
        >
          {mapDifficulty[difficulty]}
        </Badge>
        <Badge
          variant='light'
          size='sm'
          style={{
            backgroundColor: `${mapRatingToColor(overall)}20`,
            color: mapRatingToColor(overall),
          }}
        >
          {mapOverall[overall]}
        </Badge>
      </Group>

      <Divider mb='md' />

      <Spoiler
        maxHeight={200}
        showLabel='Show more'
        hideLabel='Show less'
        styles={{
          control: {
            color: 'var(--mantine-color-navyBlue-6)',
            fontWeight: 500,
          },
        }}
      >
        <Box>
          <Markdown>{body}</Markdown>
        </Box>
      </Spoiler>

      <Group justify='flex-end' mt='md'>
        <Tooltip label='Screenshot Review' withArrow>
          <ActionIcon variant='subtle' aria-label='Screenshot review'>
            <IconCamera size={20} />
          </ActionIcon>
        </Tooltip>

        {isOwner && (
          <>
            <Tooltip label='Update review' withArrow>
              <ActionIcon variant='subtle' aria-label='Edit review'>
                <IconEdit size={20} />
              </ActionIcon>
            </Tooltip>
            <Tooltip label='Delete Review' withArrow>
              <ActionIcon
                variant='subtle'
                color='red'
                aria-label='Delete review'
              >
                <IconTrash size={20} />
              </ActionIcon>
            </Tooltip>
          </>
        )}
      </Group>
    </Card>
  );
};
