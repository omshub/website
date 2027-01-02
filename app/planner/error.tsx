'use client';

import { studentTools as tools } from '@/components/studentTools';
import { PlanButton } from './PlannerControls';

export default function PlannerError({ reset }: { reset: () => void }) {
  return (
    <div className={`${tools.workspace} wrap-anywhere`}>
      <h1 className={tools.title}>Degree planner</h1>
      <p className='m-0' role='alert'>
        The planner couldn’t open. Try loading it again.
      </p>
      <PlanButton primary className='px-5!' onClick={reset}>
        Try again
      </PlanButton>
    </div>
  );
}
