'use client';

import { Button } from '@mantine/core';
import styles from './planner.module.css';

export default function PlannerError({ reset }: { reset: () => void }) {
  return (
    <div className={styles.page}>
      <h1>Degree planner</h1>
      <p role='alert'>The planner couldn’t open. Try loading it again.</p>
      <Button variant='filled' color='#006DAA' onClick={reset}>
        Try again
      </Button>
    </div>
  );
}
