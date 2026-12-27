'use client';

import tools from '@/components/StudentTools.module.css';
import styles from './planner.module.css';

export default function PlannerError({ reset }: { reset: () => void }) {
  return (
    <div className={`${tools.workspace} ${styles.page}`}>
      <h1 className={tools.title}>Degree planner</h1>
      <p role='alert'>The planner couldn’t open. Try loading it again.</p>
      <button type='button' className={styles.primary} onClick={reset}>
        Try again
      </button>
    </div>
  );
}
