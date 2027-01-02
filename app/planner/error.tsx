'use client';

import { Alert } from '@mantine/core';
import { studentTools as tools } from '@/components/studentTools';
import { PlanButton } from './PlannerControls';

export default function PlannerError({ reset }: { reset: () => void }) {
  return (
    <div className={`${tools.workspace} wrap-anywhere`}>
      <h1 className={tools.title}>Degree planner</h1>
      <Alert color='red'>
        The planner couldn’t open. Try loading it again.
      </Alert>
      <PlanButton primary className='px-5!' onClick={reset}>
        Try again
      </PlanButton>
    </div>
  );
}
