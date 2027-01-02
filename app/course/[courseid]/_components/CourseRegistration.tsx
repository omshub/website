'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Anchor,
  Button,
  Group,
  Text,
  Tooltip,
  VisuallyHidden,
} from '@mantine/core';
import { IconCheck, IconCopy } from '@tabler/icons-react';
import { programNames } from '../../../costs/format';
import { sectionProgram } from '../../../schedule/_lib/offering';
import { getTermLabel } from '../../../schedule/_lib/semesters';
import { watchSchedule } from '../../../schedule/_lib/watchSchedule';
import {
  discoverRegistration,
  getCourseRegistrationSections,
  RegistrationSection,
} from './registration';

function CrnButton({
  section,
  term,
  showSection,
}: {
  section: RegistrationSection;
  term: string;
  showSection: boolean;
}) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  const copyAttempt = useRef(0);
  const program = sectionProgram(section.sectionNumber);
  const label = program ? programNames[program] : section.sectionNumber;
  const copy = async () => {
    const attempt = ++copyAttempt.current;
    try {
      await navigator.clipboard.writeText(section.crn);
      if (attempt === copyAttempt.current) setStatus('copied');
    } catch {
      if (attempt === copyAttempt.current) setStatus('failed');
    }
  };

  return (
    <>
      <Tooltip
        label={
          status === 'copied' ? 'Copied' : `Copy CRN for ${getTermLabel(term)}`
        }
      >
        <Button
          variant='transparent'
          size='compact-sm'
          onClick={copy}
          aria-label={`Copy CRN ${section.crn} for ${label}, section ${section.sectionNumber}, ${getTermLabel(term)}`}
          rightSection={
            status === 'copied' ? (
              <IconCheck size={14} />
            ) : (
              <IconCopy size={14} />
            )
          }
          classNames={{
            root: 'h-auto min-h-8 px-1.5 py-1 text-white',
            label: 'font-semibold',
          }}
        >
          <Text component='span' size='sm' mr={6}>
            {label}
          </Text>
          {showSection && program && (
            <Text component='span' size='sm' c='#c5d3df' mr={6}>
              {section.sectionNumber}
            </Text>
          )}
          CRN {section.crn}
        </Button>
      </Tooltip>
      <Text
        component='span'
        role='status'
        aria-live='polite'
        size='xs'
        c='white'
      >
        {status === 'failed' ? (
          `Could not copy. Select CRN ${section.crn} manually.`
        ) : (
          <VisuallyHidden>
            {status === 'copied' ? `CRN ${section.crn} copied.` : ''}
          </VisuallyHidden>
        )}
      </Text>
    </>
  );
}

export default function CourseRegistration({ courseId }: { courseId: string }) {
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState<{
    courseId: string;
    term: string;
    lastUpdated?: string;
    sections: RegistrationSection[];
  } | null>(null);
  const [notice, setNotice] = useState<string>();
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setError(false);
    setResult(null);
    setNotice(undefined);
    void discoverRegistration(controller.signal)
      .then(({ snapshot, notice }) => {
        if (!active) return;
        setResult({
          courseId,
          term: snapshot.term,
          lastUpdated: snapshot.lastUpdated,
          sections: getCourseRegistrationSections(snapshot, courseId),
        });
        setNotice(notice?.message);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [courseId, retry]);

  const visible = result?.courseId === courseId ? result : null;
  useEffect(() => {
    if (!visible && !error) return;
    return watchSchedule({
      followLatest: true,
      snapshot: visible,
      onFresh(_index, next) {
        if (next) {
          setResult({
            courseId,
            term: next.term,
            lastUpdated: next.lastUpdated,
            sections: getCourseRegistrationSections(next, courseId),
          });
          setError(false);
        }
        setNotice(undefined);
      },
      onStale: () => setNotice('Registration data may be out of date.'),
    });
  }, [courseId, visible, error]);

  const scheduleLink = (
    <Anchor
      component={Link}
      href='/schedule'
      size='sm'
      c='#e8d99f'
      underline='hover'
    >
      Schedule
    </Anchor>
  );

  return (
    <Group
      component='section'
      aria-label='Course registration'
      gap={6}
      align='center'
      wrap='wrap'
    >
      {error ? (
        <>
          <Text component='span' size='sm' c='#c5d3df' role='alert'>
            CRN unavailable
          </Text>
          <Button
            variant='transparent'
            size='compact-sm'
            c='white'
            onClick={() => setRetry((value) => value + 1)}
          >
            Retry
          </Button>
          {scheduleLink}
        </>
      ) : !visible ? (
        <Text component='span' size='sm' c='#c5d3df' role='status'>
          Loading CRN…
        </Text>
      ) : (
        <>
          <Text component='span' size='sm' c='#c5d3df'>
            {getTermLabel(visible.term)}
          </Text>
          {notice && (
            <>
              <Text component='span' c='#849bad' aria-hidden='true'>
                ·
              </Text>
              <Text component='span' size='xs' c='#e8d99f' role='status'>
                {notice}
              </Text>
            </>
          )}
          <Text component='span' c='#849bad' aria-hidden='true'>
            ·
          </Text>
          {visible.sections.length ? (
            visible.sections.map((section) => (
              <CrnButton
                key={`${visible.term}-${section.crn}`}
                section={section}
                term={visible.term}
                showSection={visible.sections.length > 1}
              />
            ))
          ) : (
            <>
              <Text component='span' size='sm' c='#c5d3df'>
                Not offered this term
              </Text>
              {scheduleLink}
            </>
          )}
        </>
      )}
    </Group>
  );
}
