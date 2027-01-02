'use client';

import { Alert } from '@mantine/core';
import PageLayout from '../_components/PageLayout';
import { PlanButton } from './PlannerControls';

export default function PlannerError({ reset }: { reset: () => void }) {
  return (
    <PageLayout
      badge='Academic Planning'
      title='Degree Planner'
      titleId='planner-title'
      description='Plan courses by semester, check degree requirements, and estimate your weekly workload and tuition.'
      size='xl'
    >
      <Alert color='red'>
        The planner couldn’t open. Try loading it again.
      </Alert>
      <PlanButton primary className='px-5!' onClick={reset}>
        Try again
      </PlanButton>
    </PageLayout>
  );
}
