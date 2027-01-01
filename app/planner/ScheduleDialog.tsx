import { Modal } from '@mantine/core';
import tools from '@/components/StudentTools.module.css';
import { getTermLabel } from '../schedule/_lib/semesters';
import { getProgress, type Plan } from './_lib';
import { scheduleEdit, type ScheduleEdit } from './_lib/scheduleEdit';
import { isOff, project, type Study } from './_lib/study';
import { studyLoad, type Workloads } from './_lib/workload';
import type { Semester } from './PlanCost';
import { catalog } from './storage';
import styles from './planner.module.css';

export type CalendarSelection =
  { kind: 'term'; term: string } | Extract<ScheduleEdit, { kind: 'year' }>;

type Choice = { label: string; edit: ScheduleEdit };

function scheduleChoices(selection: CalendarSelection, study: Study): Choice[] {
  if (selection.kind === 'year') {
    const { year, off } = selection;
    return [
      {
        label: off ? `Take ${year} off` : `Resume studies in ${year}`,
        edit: selection,
      },
    ];
  }
  const { term } = selection;
  const off = isOff(study, term);
  const saved = study.targets?.[term] ?? 'auto';
  const choices: Choice[] = [
    {
      label: off ? 'Resume semester' : 'Take semester off',
      edit: { ...selection, load: off ? saved : 'off' },
    },
  ];
  for (const load of ['auto', 1, 2, 3] as const) {
    if (off && load === saved) continue;
    choices.push({
      label:
        load === 'auto'
          ? 'Auto'
          : `${load} ${load === 1 ? 'course' : 'courses'}`,
      edit: { ...selection, load },
    });
  }
  return choices;
}

export default function ScheduleDialog({
  selection,
  plan,
  study,
  current,
  semester,
  workloads,
  close,
  change,
  jump,
}: {
  selection: CalendarSelection;
  plan: Plan;
  study: Study;
  current: string;
  semester?: Semester;
  workloads: Workloads;
  close: () => void;
  change: (plan: Plan, message: string) => void;
  jump: (term: string) => void;
}) {
  const title =
    selection.kind === 'year' ? selection.year : getTermLabel(selection.term);
  const off = selection.kind === 'term' && isOff(study, selection.term);
  const options = scheduleChoices(selection, study).map(({ label, edit }) => ({
    label,
    next: scheduleEdit(plan, study, current, edit),
  }));
  return (
    <Modal
      opened
      centered
      title={title}
      onClose={close}
      returnFocus={false}
      closeButtonProps={{ 'aria-label': 'Close schedule editor' }}
      classNames={{
        content: tools.drawer,
        title: tools.drawerTitle,
        header: tools.drawerHeader,
        close: tools.close,
      }}
    >
      <div
        className={`${styles.page} ${styles.scheduleDialog}`}
        data-clarity-mask='true'
        data-nosnippet=''
      >
        {selection.kind === 'year' ? (
          <p>
            {selection.off
              ? 'Reserve spring, summer and fall as breaks. Planned courses move to later semesters in order.'
              : 'Restore the saved course goals for this year.'}
            {!selection.off && study.skipSummers && ' Summer stays off.'}
          </p>
        ) : (
          <>
            <p>
              {semester
                ? `${semester.items.map(({ courseId }) => catalog[courseId].title).join(' + ')} · ${studyLoad(semester.items, workloads).label}`
                : off
                  ? 'Semester off'
                  : selection.term < study.start
                    ? 'Before start'
                    : 'Available for courses'}
            </p>
            <p className={styles.caption}>
              Choose a course count to reschedule in order. Auto follows your
              study pace ({study.pace}).
              {off &&
                ` Resume restores ${study.targets?.[selection.term] ?? 'Auto'}. Choosing another count also reopens the semester.`}
            </p>
          </>
        )}
        {options.map(({ label, next }, index) => {
          const finish =
            next &&
            project(next, getProgress(next), next.study ?? study, current)
              .finish;
          const date = finish ? getTermLabel(finish) : 'Beyond Fall 2099';
          return (
            <button
              type='button'
              key={label}
              className={styles.scheduleOption}
              aria-label={label}
              aria-describedby={`preview-${index}`}
              aria-pressed={next === plan}
              disabled={!next || next === plan}
              onClick={() => {
                if (!next) return;
                change(next, `${title} updated. Estimated finish: ${date}.`);
                close();
              }}
            >
              {label}
              <span id={`preview-${index}`}>
                {next === plan && 'Current · '}
                {next ? `Finish: ${date}` : 'Unavailable'}
              </span>
            </button>
          );
        })}
        {options.some(({ next }) => !next) && (
          <p className={styles.caption}>
            Completed courses and courses before today’s semester or your start
            stay in place. Courses can’t move beyond Fall 2099.
          </p>
        )}
        <button
          type='button'
          className={styles.primary}
          onClick={() => {
            close();
            jump(selection.kind === 'year' ? `${title}02` : selection.term);
          }}
        >
          View / edit courses
        </button>
      </div>
    </Modal>
  );
}
