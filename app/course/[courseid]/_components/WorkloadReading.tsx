import type { ReactNode } from 'react';
import styles from './historicalWorkload.module.css';

export default function WorkloadReading({
  label,
  hours,
  children,
}: {
  label: ReactNode;
  hours: number | string;
  children: ReactNode;
}) {
  const value = Number(hours);
  const unit = value === 1 ? 'hour' : 'hours';
  return (
    <div
      className={styles.reading}
      data-scale={value > 60 ? 180 : value > 30 ? 60 : 30}
    >
      <div className={styles.line}>
        <strong>{label}</strong>
        <span className={styles.value}>
          <b>{hours}</b> <span className={styles.srOnly}>{unit} per week</span>
          <span aria-hidden='true'>h/wk</span>
        </span>
      </div>
      <div>{children}</div>
      <div className={styles.track} aria-hidden='true'>
        <span style={{ width: `calc(${value} * 100% / var(--hours))` }} />
      </div>
    </div>
  );
}
