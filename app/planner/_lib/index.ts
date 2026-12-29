import { courses, formerIds } from './courses';
import type { Study } from './study';
import { programs, type ProgramId, type Requirement } from './curriculum';

export { courses, type Course } from './courses';
export {
  programs,
  type Program,
  type ProgramId,
  type Track,
} from './curriculum';

export interface PlanItem {
  courseId: string;
  term: string;
  completed: boolean;
}

export interface Plan {
  program: ProgramId;
  track: string;
  items: readonly PlanItem[];
  shortlist?: readonly string[];
  target?: number;
  study?: Study;
}

export interface Decision extends Requirement {
  matched: string[];
  completed: string[];
}

export interface Progress {
  decisions: Decision[];
  completedCredits: number;
  plannedCredits: number;
  remainingCredits: number;
  warnings: string[];
}

const byId = new Map(courses.map((course) => [course.id, course]));

// Reserve one slot for cross-listings and potentially overlapping topics.
// Only the submitted course ID can establish eligibility for that slot.
const sharedCredit: Record<string, string> = {
  'MGT-6748': 'ISYE-6748',
  'CSE-6748': 'ISYE-6748',
  'ECE-6727': 'CS-6727',
  'PUBP-6727': 'CS-6727',
  'ECE-6747': 'CS-6747',
  'ECE-8833': 'CS-6239',
  'PUBP-8833': 'CS-6239',
  'PUBP-8803-IR': 'CS-6261',
};

export function creditKey(courseId: string) {
  return sharedCredit[courseId] ?? courseId;
}

interface Candidate extends PlanItem {
  creditKey: string;
  credits: number;
}

function candidates(plan: Plan, warnings: string[]) {
  const unique = new Map<string, Candidate>();
  for (const item of plan.items) {
    const courseId = formerIds[item.courseId] ?? item.courseId;
    const course = byId.get(courseId);
    if (!course || !/^\d{4}(02|05|08)$/.test(item.term)) {
      warnings.push(
        `${item.courseId}: unknown course or term. No credit counted.`,
      );
      continue;
    }
    const previous = unique.get(courseId);
    if (previous) {
      warnings.push(
        `${course.code}: repeated course or former number. Counted at most once.`,
      );
      if (previous.completed && !item.completed) continue;
      if (previous.completed === item.completed && previous.term <= item.term)
        continue;
    }
    unique.set(courseId, {
      courseId,
      term: item.term,
      completed: item.completed,
      creditKey: creditKey(courseId),
      credits: course.credits,
    });
  }
  return Array.from(unique.values()).sort(
    (a, b) =>
      Number(b.completed) - Number(a.completed) ||
      a.term.localeCompare(b.term) ||
      a.courseId.localeCompare(b.courseId),
  );
}

interface Match {
  item: Candidate;
  decision: Decision;
}

interface Assignment {
  counts: number[];
  outside: number;
  completed: number;
  matches: Match[];
}

function better(a: Assignment, b: Assignment) {
  if (a.matches.length !== b.matches.length)
    return a.matches.length > b.matches.length;
  if (a.completed !== b.completed) return a.completed > b.completed;
  // Prefer the earlier, more specific requirements over free electives.
  const i = a.counts.findIndex((count, index) => count !== b.counts[index]);
  return i !== -1 && a.counts[i] > b.counts[i];
}

function assign(decisions: Decision[], items: Candidate[], program: ProgramId) {
  const groups = new Map<string, Candidate[]>();
  for (const item of items) {
    const group = groups.get(item.creditKey);
    if (group) group.push(item);
    else groups.set(item.creditKey, [item]);
  }

  let best: Assignment = {
    counts: decisions.map(() => 0),
    outside: 0,
    completed: 0,
    matches: [],
  };
  const states = new Map([['', best]]);
  // At each credit group, only requirement counts and the CS cap constrain
  // later choices. Retain the most completed plan per such state.
  groups.forEach((group) => {
    const prior = Array.from(states.values());
    for (const item of group) {
      const outsideCredits =
        program === 'cs' && !/^CSE?-/.test(item.courseId) ? item.credits : 0;
      // Prefer putting the later course in a broader slot when two paths tie.
      for (let index = decisions.length - 1; index >= 0; index--) {
        const decision = decisions[index];
        if (!decision.options.includes(item.courseId)) continue;
        for (const state of prior) {
          const outside = state.outside + outsideCredits;
          if (outside > 6 || state.counts[index] === decision.required)
            continue;
          const counts = state.counts.slice();
          counts[index]++;
          const key = `${outside}:${counts.join(',')}`;
          const completed = state.completed + Number(item.completed);
          const previous = states.get(key);
          if (previous && previous.completed >= completed) continue;
          const next = {
            counts,
            outside,
            completed,
            matches: [...state.matches, { item, decision }],
          };
          states.set(key, next);
          if (better(next, best)) best = next;
        }
      }
    }
  });
  return new Map(best.matches.map((match) => [match.item.creditKey, match]));
}

function checkPracticum(
  plan: Plan,
  items: Candidate[],
  practicum: Candidate,
  progress: Progress,
) {
  const { decisions, warnings } = progress;
  const earlier = items.filter(
    (item) =>
      item.completed &&
      item.term < practicum.term &&
      item.creditKey !== practicum.creditKey,
  );
  const prior = assign(decisions, earlier, plan.program);
  const core =
    plan.program === 'a' ? ['CSE-6242', 'MGT-6203'] : ['CS-6035', 'PUBP-6725'];
  if (prior.size < 8 || core.some((id) => !prior.has(id))) {
    const names = core.map((id) => id.replace('-', ' ')).join(' and ');
    warnings.push(
      `The plan needs eight completed courses before the practicum, including ${names}. Concurrent courses do not count.`,
    );
  }
  if (
    plan.program === 'cy' &&
    plan.track === 'security' &&
    !prior.has('CS-6264') &&
    !prior.has('CS-6265')
  ) {
    warnings.push(
      'Finish CS 6264 or CS 6265 before the Information Security practicum.',
    );
  }
}

export function getProgress(plan: Plan): Progress {
  const program = programs[plan.program];
  const track = program.tracks.find(({ id }) => id === plan.track);
  const progress: Progress = {
    decisions: [],
    completedCredits: 0,
    plannedCredits: 0,
    remainingCredits: program.credits,
    warnings: [],
  };
  if (!track) {
    progress.warnings.push(
      'Choose a track in this program to see requirements.',
    );
    return progress;
  }
  progress.decisions = track.requirements.map((requirement) => ({
    ...requirement,
    matched: [],
    completed: [],
  }));
  const items = candidates(plan, progress.warnings);
  const matches = assign(progress.decisions, items, plan.program);
  for (const item of items) {
    const match = matches.get(item.creditKey);
    if (match?.item !== item) {
      let reason = 'No open eligible requirement';
      if (match) {
        reason = `Possible overlap with ${match.item.courseId}. Confirm with advising`;
      } else if (plan.program === 'cs' && !/^CSE?-/.test(item.courseId)) {
        reason =
          'Check elective space and the 6-credit limit outside CS and CSE';
      }
      progress.warnings.push(`${item.courseId}: ${reason}. No credit counted.`);
      continue;
    }
    match.decision.matched.push(item.courseId);
    if (item.completed) {
      match.decision.completed.push(item.courseId);
      progress.completedCredits += item.credits;
    } else {
      progress.plannedCredits += item.credits;
    }
    progress.remainingCredits -= item.credits;
    if (match.decision.id === 'practicum') {
      checkPracticum(plan, items, item, progress);
    }
  }
  return progress;
}
