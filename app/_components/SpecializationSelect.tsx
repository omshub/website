'use client';

import { useMemo } from 'react';
import { Select } from '@mantine/core';
import { IconBriefcase } from '@tabler/icons-react';
import { programs } from '../costs/format';
import type { Program } from '../costs/pricing';
import type { SpecializationMap } from './specializations';

interface SpecializationSelectProps {
  program: Program | 'all';
  specializations: SpecializationMap;
  value: string | null;
  onChange: (id: string | null) => void;
  className?: string;
}

export default function SpecializationSelect({
  program,
  specializations,
  value,
  onChange,
  className,
}: SpecializationSelectProps) {
  const data = useMemo(() => {
    const tracks = Object.values(specializations);
    const optionsFor = (id: Program) =>
      tracks
        .filter((track) => track.programId === id)
        .map((track) => ({ value: track.specializationId, label: track.name }))
        .sort((a, b) => a.label.localeCompare(b.label));
    const options =
      program === 'all'
        ? programs.map(({ value, label }) => ({
            group: label,
            items: optionsFor(value),
          }))
        : optionsFor(program);
    return [{ value: '', label: 'All Courses' }, ...options];
  }, [program, specializations]);

  return (
    <Select
      label='Specialization'
      className={className}
      data={data}
      value={value ?? ''}
      onChange={(id) => onChange(id || null)}
      disabled={data.length === 1}
      leftSection={<IconBriefcase size={16} aria-hidden />}
      searchable
      clearable={Boolean(value)}
      clearButtonProps={{
        'aria-label': 'Clear specialization',
        'aria-hidden': false,
        tabIndex: 0,
      }}
      placeholder='All Courses'
    />
  );
}
