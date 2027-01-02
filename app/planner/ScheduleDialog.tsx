import { Modal } from '@mantine/core';
import { getTermLabel } from '../schedule/_lib/semesters';
import { getProgress, type Plan } from './_lib';
import { scheduleEdit, type ScheduleEdit } from './_lib/scheduleEdit';
import { isOff, project, type Study } from './_lib/study';
import { courseHours, studyLoad, type Workloads } from './_lib/workload';
import type { Semester } from './PlanCost';
import { PlanButton, plannerModal } from './PlannerControls';
import { catalog } from './storage';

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
  browse,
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
  browse: (term: string) => void;
}) {
  const title =
    selection.kind === 'year' ? selection.year : getTermLabel(selection.term);
  const off = selection.kind === 'term' && isOff(study, selection.term);
  const addCourse =
    selection.kind === 'term' && !off
      ? () => {
          close();
          browse(selection.term);
        }
      : undefined;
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
      classNames={plannerModal}
    >
      <div
        className='grid gap-2 wrap-anywhere [&_p]:m-0'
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
        ) : semester ? (
          <>
            <ul className='m-0 grid list-none gap-2 p-0'>
              {semester.items.map(({ courseId, completed }) => {
                const course = catalog[courseId];
                return (
                  <li key={courseId}>
                    <strong className='block text-pretty font-semibold'>
                      {course.title}
                    </strong>
                    <span className='flex flex-wrap justify-between gap-x-2 text-sm/normal text-st-muted'>
                      <span>
                        {course.code}
                        {completed && ' · Completed'}
                      </span>
                      <span className='tabular-nums'>
                        {courseHours(workloads[courseId])}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
            {semester.items.length > 1 && (
              <p className='border-0 border-t border-solid border-st-line pt-2 text-right text-sm/normal font-semibold tabular-nums'>
                {studyLoad(semester.items, workloads).label}
              </p>
            )}
          </>
        ) : (
          <p>
            {off
              ? 'Semester off'
              : selection.term < study.start
                ? 'Before start'
                : 'Available for courses'}
          </p>
        )}
        <div className='flex flex-wrap gap-2'>
          <PlanButton
            primary={!!semester || !addCourse}
            className='grow border-st-line!'
            onClick={() => {
              close();
              jump(selection.kind === 'year' ? `${title}02` : selection.term);
            }}
          >
            View / edit courses
          </PlanButton>
          {addCourse && (
            <PlanButton
              primary={!semester}
              className='grow border-st-line!'
              onClick={addCourse}
            >
              Add a course
            </PlanButton>
          )}
        </div>
        {selection.kind === 'term' && (
          <p className='pt-2 text-sm/normal text-st-muted'>
            Choose a course count to reschedule in order. Auto follows your
            study pace ({study.pace}).
            {off &&
              ` Resume restores ${study.targets?.[selection.term] ?? 'Auto'}. Choosing another count also reopens the semester.`}
          </p>
        )}
        {options.map(({ label, next }, index) => {
          const finish =
            next &&
            project(next, getProgress(next), next.study ?? study, current)
              .finish;
          const date = finish ? getTermLabel(finish) : 'Beyond Fall 2099';
          return (
            <PlanButton
              key={label}
              className='flex-wrap justify-between! border-st-line! px-3! aria-pressed:disabled:border-st-brand! aria-pressed:disabled:text-st-brand'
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
              <span
                className='text-[0.8125rem] font-medium text-st-muted'
                id={`preview-${index}`}
              >
                {next === plan && 'Current · '}
                {next ? `Finish: ${date}` : 'Unavailable'}
              </span>
            </PlanButton>
          );
        })}
        {options.some(({ next }) => !next) && (
          <p className='text-sm/normal text-st-muted'>
            Completed courses and courses before today’s semester or your start
            stay in place. Courses can’t move beyond Fall 2099.
          </p>
        )}
      </div>
    </Modal>
  );
}
