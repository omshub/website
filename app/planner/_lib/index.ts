import { courses, formerIds } from './courses';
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
      creditKey: sharedCredit[courseId] ?? courseId,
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

function assign(decisions: Decision[], items: Candidate[], program: ProgramId) {
  const matches = new Map<string, Match>();
  let outsideCredits = 0;

  // Fill specific requirements first. Move an earlier choice only if it has a
  // replacement, so every successful path adds one distinct course.
  function fill(decision: Decision, seen: Set<string>): boolean {
    for (const reassign of [false, true]) {
      for (const item of items) {
        const { creditKey, courseId } = item;
        if (seen.has(creditKey) || !decision.options.includes(courseId))
          continue;
        const previous = matches.get(creditKey);
        if (previous) {
          if (!reassign) continue;
          seen.add(creditKey);
          if (!fill(previous.decision, seen)) continue;
        } else if (program === 'cs' && !/^CSE?-/.test(courseId)) {
          if (outsideCredits + item.credits > 6) continue;
          outsideCredits += item.credits;
        }
        matches.set(creditKey, { item, decision });
        return true;
      }
    }
    return false;
  }

  for (const decision of decisions) {
    for (let slot = 0; slot < decision.required; slot++) {
      if (!fill(decision, new Set())) break;
    }
  }
  return matches;
}

function checkPracticum(
  plan: Plan,
  matches: Map<string, Match>,
  practicum: Candidate,
  warnings: string[],
) {
  const prior = new Set<string>();
  matches.forEach(({ item }) => {
    if (item.term < practicum.term && item.completed) prior.add(item.courseId);
  });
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
      checkPracticum(plan, matches, item, progress.warnings);
    }
  }
  return progress;
}
