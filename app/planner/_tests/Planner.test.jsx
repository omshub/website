import { MantineProvider } from '@mantine/core';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { syntheticSchedule } from '../../../test/fixtures/syntheticSchedule';
import { programs } from '../_lib';
import Planner from '../Planner';
import PlannerError from '../error';
import { semesterChoices } from '../Timeline';
import { guestKey } from '../storage';

beforeAll(() => {
  HTMLElement.prototype.scrollIntoView = jest.fn();
});
afterAll(() => {
  delete HTMLElement.prototype.scrollIntoView;
});

beforeEach(() => {
  window.history.replaceState(null, '', '/planner');
  window.localStorage.clear();
});

afterEach(() => jest.restoreAllMocks());

function planner(schedule = syntheticSchedule, workloads) {
  return render(
    <MantineProvider>
      <Planner schedule={schedule} workloads={workloads} />
    </MantineProvider>,
  );
}

function change(label, value) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function click(name) {
  fireEvent.click(screen.getByRole('button', { name }));
}

function compare(code) {
  change('Search courses', code);
  fireEvent.keyDown(screen.getByLabelText('Search courses'), { key: 'Enter' });
}

function place(term, action = 'Add') {
  const year = term.slice(0, 4);
  const season = { '02': 'Spring', '05': 'Summer', '08': 'Fall' }[
    term.slice(4)
  ];
  change('Plan year', year);
  click(`${action} to ${season} ${year}`);
}

function add(code, term = '203202') {
  compare(code);
  place(term);
}

function cost() {
  return screen.getByRole('region', { name: 'Current plan cost' });
}

function amounts() {
  return within(cost())
    .queryAllByRole('definition')
    .map((el) => el.textContent);
}

function progress() {
  return within(screen.getByRole('region', { name: 'Degree progress' }))
    .getAllByRole('listitem')
    .map((el) => el.textContent);
}

function tileOrder(region) {
  return within(region)
    .queryAllByRole('button', { name: /^Move / })
    .map((button) => button.getAttribute('aria-label').replace(/^Move /, ''));
}

function layoutBoard({ laneHeight = 200, scrollOffset = () => 0 } = {}) {
  const rect = (top, height) => ({
    top,
    bottom: top + height,
    left: 0,
    right: 640,
    width: 640,
    height,
    x: 0,
    y: top,
    toJSON: () => ({}),
  });
  const spring = screen.getByRole('region', { name: 'Spring 2032' });
  const summer = screen.getByRole('region', { name: 'Summer 2032' });
  const fall = screen.getByRole('region', { name: 'Fall 2032' });
  const regionTops = [
    [spring, 0],
    [summer, laneHeight],
    [fall, laneHeight * 2],
  ];
  const rects = new Map(
    regionTops.map(([region, top]) => [region, rect(top, laneHeight)]),
  );
  for (const [region, top] of regionTops) {
    Array.from(region.querySelectorAll('[data-course-id]')).forEach(
      (tile, index) => {
        rects.set(tile, rect(top + 40 + index * 60, 50));
      },
    );
  }
  jest
    .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
    .mockImplementation(function getRect() {
      const base = rects.get(this) ?? rect(0, 0);
      const offset = scrollOffset();
      if (!offset) return base;
      return {
        ...base,
        top: base.top - offset,
        bottom: base.bottom - offset,
        y: base.y - offset,
      };
    });
  return { spring, summer, fall, rects };
}

function startPointerDrag(handle, x, y) {
  fireEvent.pointerDown(handle, {
    pointerId: 1,
    pointerType: 'mouse',
    button: 0,
    clientX: x,
    clientY: y,
  });
}

function movePointer(x, y) {
  fireEvent.pointerMove(window, {
    pointerId: 1,
    pointerType: 'mouse',
    clientX: x,
    clientY: y,
  });
}

function endPointerDrag(x, y) {
  fireEvent.pointerUp(window, {
    pointerId: 1,
    pointerType: 'mouse',
    clientX: x,
    clientY: y,
  });
}

function setViewportSize(width, height) {
  const widthDescriptor = Object.getOwnPropertyDescriptor(window, 'innerWidth');
  const heightDescriptor = Object.getOwnPropertyDescriptor(
    window,
    'innerHeight',
  );
  Object.defineProperty(window, 'innerWidth', {
    configurable: true,
    value: width,
  });
  Object.defineProperty(window, 'innerHeight', {
    configurable: true,
    value: height,
  });
  return () => {
    if (widthDescriptor) {
      Object.defineProperty(window, 'innerWidth', widthDescriptor);
    } else {
      delete window.innerWidth;
    }
    if (heightDescriptor) {
      Object.defineProperty(window, 'innerHeight', heightDescriptor);
    } else {
      delete window.innerHeight;
    }
  };
}

function pointerClick(element, { pointerId = 1, x = 0, y = 0 } = {}) {
  const event = new MouseEvent('click', {
    bubbles: true,
    cancelable: true,
    detail: 1,
    clientX: x,
    clientY: y,
  });
  if (pointerId != null) {
    Object.defineProperty(event, 'pointerId', { value: pointerId });
  }
  fireEvent(element, event);
}

function workloadMeter(region, hours) {
  const metric = within(region).getByText(hours);
  return metric.parentElement.nextElementSibling;
}

function costMeter(region) {
  const metric = within(region).getByText('Term cost');
  return metric.parentElement.nextElementSibling;
}

test('expands just one calendar year on demand and restores its cells on close', () => {
  planner();
  change('Starting semester', '203202');
  const calendar = within(
    screen.getByRole('region', { name: 'Program timeline' }),
  );
  expect(
    calendar.getByRole('button', { name: 'Compact', pressed: true }),
  ).toBeVisible();
  expect(screen.queryByRole('heading', { name: /^My \d{4} plan$/ })).toBeNull();
  expect(screen.queryByLabelText('Plan year')).toBeNull();
  expect(screen.queryByRole('region', { name: 'Spring 2032' })).toBeNull();
  expect(
    calendar.getByRole('button', { name: 'View Spring 2032: 1 to place' }),
  ).toBeEnabled();

  click('Edit courses');
  expect(calendar.getByRole('heading', { name: 'My 2032 plan' })).toBeVisible();
  expect(
    screen.queryByRole('button', {
      name: /^(Edit|View) (Spring|Summer|Fall) 2032\b/,
    }),
  ).toBeNull();
  click('View Fall 2033: 1 to place');
  expect(calendar.getByRole('heading', { name: 'Fall 2033' })).toHaveFocus();
  expect(screen.getByLabelText('Plan year')).toHaveValue('2033');
  expect(screen.queryByRole('region', { name: 'Spring 2032' })).toBeNull();
  expect(
    calendar.getByRole('button', { name: 'View Spring 2032: 1 to place' }),
  ).toBeEnabled();
  expect(
    screen.queryByRole('button', {
      name: /^(Edit|View) (Spring|Summer|Fall) 2033\b/,
    }),
  ).toBeNull();

  click('Close editor');
  expect(screen.queryByLabelText('Plan year')).toBeNull();
  expect(screen.queryByRole('region', { name: 'Fall 2033' })).toBeNull();
  expect(
    calendar.getByRole('button', { name: 'View Fall 2033: 1 to place' }),
  ).toBeEnabled();
});

test('keeps long course titles distinct in the editor, both calendar views and semester dialog', async () => {
  planner(syntheticSchedule, { 'CS-6264': 14, 'CS-6265': 18 });
  const defenses = 'Information Security Lab: System and Network Defenses';
  const reverse =
    'Information Security Lab: Reverse Engineering and Binary Exploitation';
  add('CS 6264');
  click('Mark complete: CS 6264');
  add('CS 6265');
  const spring = screen.getByRole('region', { name: 'Spring 2032' });
  expect(spring).toHaveTextContent(defenses);
  expect(spring).toHaveTextContent(reverse);

  click('Detailed');
  expect(screen.queryByLabelText('Plan year')).toBeNull();
  const detailed = screen.getByRole('button', { name: 'Edit Spring 2032' });
  expect(detailed).toHaveTextContent(defenses);
  expect(detailed).toHaveTextContent(reverse);
  expect(detailed).toHaveTextContent('CS 6264');
  expect(detailed).toHaveTextContent('CS 6265');
  expect(detailed).toHaveTextContent('32 h/week');

  click(/^View Spring 2032: 1 done · 1 planned/);
  expect(screen.getByRole('heading', { name: 'Spring 2032' })).toHaveFocus();
  click('Compact');
  expect(screen.queryByLabelText('Plan year')).toBeNull();
  const compact = screen.getByRole('button', { name: 'Edit Spring 2032' });
  expect(compact).toHaveTextContent(defenses);
  expect(compact).toHaveTextContent(reverse);

  click('Edit Spring 2032');
  const dialog = await screen.findByRole('dialog', { name: 'Spring 2032' });
  expect(within(dialog).getByText(defenses)).toBeVisible();
  expect(within(dialog).getByText(reverse)).toBeVisible();
  expect(dialog).toHaveTextContent('CS 6264');
  expect(dialog).toHaveTextContent('CS 6265');
});

test('search, add, edit and undo by keyboard without publishing a course or adding it twice', () => {
  const network = jest.fn();
  const original = window.fetch;
  window.fetch = network;
  const { container } = planner();
  change('Residency for estimates', 'inState');
  expect(progress()).toEqual(['Completed 0', 'Planned 0', 'Remaining 30']);
  const search = screen.getByLabelText('Search courses');
  click('Find a course');
  expect(search).toHaveFocus();
  change('Search courses', 'not a valid course');
  expect(screen.getByText(/No match in this track/)).toBeVisible();
  fireEvent.keyDown(search, { key: 'Escape' });
  expect(search).toHaveValue('');
  change('Search courses', 'cs6515');
  fireEvent.keyDown(search, { key: 'Enter' });
  expect(
    screen.getByRole('heading', { name: /Compare CS 6515/ }),
  ).toHaveFocus();
  expect(progress()[1]).toBe('Planned 0');
  place('202308');
  expect(screen.getByRole('heading', { name: 'My 2023 plan' })).toHaveFocus();
  expect(screen.getByRole('status')).toHaveTextContent(
    'Added CS 6515 to Fall 2023.',
  );
  expect(progress()).toEqual(['Completed 0', 'Planned 3', 'Remaining 27']);
  compare('CS-6515');
  expect(screen.getByText(/Currently in Fall 2023/)).toBeVisible();
  expect(progress()[1]).toBe('Planned 3');
  expect(screen.getByRole('button', { name: 'Already here' })).toBeDisabled();
  click('Cancel comparison');
  click('Mark complete: CS 6515');
  expect(progress()).toEqual(['Completed 3', 'Planned 0', 'Remaining 27']);
  click('Edit: CS 6515');
  place('203205', 'Move');
  expect(screen.getByRole('heading', { name: 'Summer 2032' })).toBeVisible();
  expect(screen.queryByRole('heading', { name: 'Fall 2023' })).toBeNull();
  click('Undo completion: CS 6515');
  expect(progress()[1]).toBe('Planned 3');
  click('Edit: CS 6515');
  click('Remove course');
  expect(progress()[2]).toBe('Remaining 30');
  expect(window.location.href).toBe('http://localhost/planner');
  window.fetch = original;
  expect(network).not.toHaveBeenCalled();
  expect(container.querySelector('form')).toBeNull();
  expect(
    Array.from(container.querySelectorAll('a'), (el) =>
      el.getAttribute('href'),
    ),
  ).toEqual(['/schedule', '/costs']);
});

test('retains independent plans, tracks and completion after reload, then clears only with consent', () => {
  const first = planner();
  add('6515');
  click('Mark complete: CS 6515');
  change('Specialization', 'ml');
  expect(
    screen.getByRole('button', { name: 'Undo completion: CS 6515' }),
  ).toBeVisible();
  change('Program', 'a');
  expect(progress()[0]).toBe('Completed 0');
  change('Track', 'business');
  const results = screen.getByRole('list', { name: 'Matching courses' });
  fireEvent.click(within(results).getAllByRole('button')[0]);
  place('203202');
  first.unmount();
  planner();
  expect(screen.getByLabelText('Program')).toHaveValue('a');
  expect(screen.getByLabelText('Track')).toHaveValue('business');
  expect(screen.queryByLabelText('Plan year')).toBeNull();
  click('Edit courses');
  expect(screen.getByRole('button', { name: /Mark complete:/ })).toBeVisible();
  change('Program', 'cs');
  expect(screen.queryByLabelText('Plan year')).toBeNull();
  expect(screen.getByLabelText('Specialization')).toHaveValue('ml');
  expect(progress()[0]).toBe('Completed 3');
  jest
    .spyOn(window, 'confirm')
    .mockReturnValueOnce(false)
    .mockReturnValueOnce(true);
  click('Clear plan');
  expect(progress()[0]).toBe('Completed 3');
  click('Clear plan');
  expect(progress()[0]).toBe('Completed 0');
  change('Program', 'a');
  click('Edit courses');
  expect(screen.getByRole('button', { name: /Mark complete:/ })).toBeVisible();
});

test.each(Object.values(programs))(
  '$name tracks offer real choices through the requirement list',
  (program) => {
    planner();
    change('Program', program.id);
    const selector = program.id === 'cs' ? 'Specialization' : 'Track';
    expect(
      Array.from(
        screen.getByLabelText(selector).options,
        (option) => option.text,
      ),
    ).toEqual(program.tracks.map((track) => track.name));
    for (const track of program.tracks) {
      change(selector, track.id);
      expect(screen.getByLabelText(selector)).toHaveDisplayValue(track.name);
      const requirements = screen.getByRole('region', {
        name:
          program.id === 'cs'
            ? 'Specialization requirements'
            : 'Track requirements',
      });
      const group = requirements.querySelector('details');
      fireEvent.click(group.querySelector('summary'));
      const choice = group.querySelector('button');
      fireEvent.click(choice);
      const preview = screen.getByRole('heading', { name: /^Compare / });
      expect(preview).toHaveFocus();
      expect(preview).toHaveTextContent(
        choice.querySelector('strong').textContent,
      );
      expect(
        screen.getByRole('button', { name: /^Add to Spring/ }),
      ).toBeEnabled();
      expect(requirements).toHaveTextContent(program.source);
    }
  },
);

test('shares the selected path and known hours, without changing a previous browser draft', async () => {
  const view = planner(null, { 'CS-6515': 9 });
  change('Specialization', 'systems');
  add('6515');
  click('Share plan');
  const dialog = await screen.findByRole('dialog', { name: 'Share plan' });
  expect(dialog).toHaveTextContent('Specialization: Computing Systems');
  expect(dialog).toHaveTextContent('9 h/week');
  const before = window.localStorage.getItem(guestKey);
  view.unmount();

  window.history.replaceState(
    null,
    '',
    '/planner#plan=v1.a.tools.1.202805~CSE-6040',
  );
  const reader = planner(null, { 'CSE-6040': 7 });
  expect(screen.getByText('Summer 2028').parentElement).toHaveTextContent(
    '7 h/week',
  );
  expect(window.localStorage.getItem(guestKey)).toBe(before);
  click('Make a copy on this device');
  expect(JSON.parse(window.localStorage.getItem(guestKey)).plans).toEqual(
    JSON.parse(before).plans,
  );
  change('Track', 'business');
  reader.unmount();
  planner();
  expect(screen.getByLabelText('Track')).toHaveValue('business');
  change('Browser plan', '');
  expect(screen.getByLabelText('Specialization')).toHaveValue('systems');
  click('Edit courses');
  expect(
    screen.getByRole('button', { name: 'Mark complete: CS 6515' }),
  ).toBeVisible();
});

test('does not project spare hours when two practicum listings overlap', () => {
  planner(null, { 'ISYE-6748': 10, 'MGT-6748': 11 });
  change('Program', 'a');
  add('ISYE-6748');
  compare('MGT-6748');
  const spring = screen.getByRole('region', { name: 'Spring 2032' });
  expect(spring).toHaveTextContent('Possible overlap');
  expect(spring).not.toHaveTextContent(/21 h\/week|h free/);
  expect(screen.getByRole('region', { name: 'Summer 2032' })).toHaveTextContent(
    '11 h/week',
  );
});

test('combines all term credits under one fee, uses residency and never reuses a different term’s rate', () => {
  planner();
  change('Residency for estimates', 'inState');
  add('6515');
  expect(screen.getByText('Estimated $310.14')).toBeVisible();
  expect(amounts()).toEqual(['$300.03', '$10.11', '$310.14']);
  click('Mark complete: CS 6515');
  add('7641');
  expect(cost()).toHaveTextContent('Includes completed courses');
  expect(amounts()).toEqual(['$600.06', '$27.47', '$627.53']);
  expect(screen.getByText('Estimated $627.53')).toBeVisible();
  change('Residency for estimates', 'outOfState');
  expect(screen.getByText('Estimated $687.59')).toBeVisible();
  expect(amounts()).toEqual(['$660.12', '$27.47', '$687.59']);
  click('Edit: CS 6515');
  place('202308', 'Move');
  expect(screen.getByText('Estimate unavailable')).toBeVisible();
  expect(
    screen.queryByRole('region', { name: 'Other planned semesters' }),
  ).toBeNull();
  for (const name of ['Spring 2023', 'Summer 2023', 'Fall 2023']) {
    expect(screen.getByRole('heading', { name })).toBeVisible();
  }
  expect(screen.queryByRole('region', { name: 'Spring 2032' })).toBeNull();
  expect(
    screen.getByRole('button', { name: 'Edit Spring 2032' }),
  ).toHaveTextContent('Machine Learning');
  expect(cost()).toHaveTextContent('Partial subtotal');
  expect(cost()).toHaveTextContent('1 of 2 semesters priced');
  expect(cost()).toHaveTextContent('Rates unavailable for Fall 2023');
  expect(amounts()).toEqual(['$330.06', '$10.11', '$340.17']);
  click('View Spring 2032: 1 planned');
  expect(screen.getByRole('heading', { name: 'Spring 2032' })).toHaveFocus();
  expect(screen.getByRole('region', { name: 'Spring 2032' })).toHaveTextContent(
    'Estimated $340.17',
  );
  click('Edit: CS 7641');
  click('Remove course');
  expect(cost()).toHaveTextContent('0 of 1 semester priced');
  expect(cost()).not.toHaveTextContent('$');
  expect(amounts()).toEqual([]);
});

test('prices the whole schedule, including summer, but saves neither prices nor residency', () => {
  const first = planner();
  expect(cost()).toHaveTextContent('Add a course');
  add('6601');
  add('6515', '203205');
  expect(cost()).toHaveTextContent('Choose your residency');
  expect(amounts()).toEqual([]);
  change('Residency for estimates', 'inState');
  expect(amounts()).toEqual(['$573.36', '$16.11', '$589.47']);
  expect(cost()).toHaveTextContent('2 of 2 semesters priced');
  expect(cost()).toHaveTextContent('Estimated total');
  expect(screen.getByText('Estimated $279.33')).toBeVisible();
  change('Residency for estimates', '');
  expect(screen.queryByText(/\$/)).toBeNull();
  change('Residency for estimates', 'inState');
  click('Mark complete: CS 6601');
  first.unmount();
  const updated = {
    ...syntheticSchedule,
    terms: syntheticSchedule.terms.slice(1),
  };
  planner(updated);
  expect(screen.getByLabelText('Residency for estimates')).toHaveValue('');
  expect(amounts()).toEqual([]);
  change('Residency for estimates', 'inState');
  expect(amounts()).toEqual(['$300.03', '$10.11', '$310.14']);
  expect(cost()).toHaveTextContent('Rates unavailable for Summer 2032');
  add('7641', '202508');
  expect(cost()).toHaveTextContent(
    'Rates unavailable for Fall 2025, Summer 2032',
  );
  change('Program', 'a');
  expect(amounts()).toEqual([]);
  add('ISYE 6748');
  expect(amounts()).toEqual(['$1,200.24', '$27.47', '$1,227.71']);
  change('Program', 'cy');
  add('CS 6727');
  expect(amounts()).toEqual(['$1,500.35', '$27.47', '$1,527.82']);
  change('Program', 'cs');
  expect(amounts()).toEqual(['$300.03', '$10.11', '$310.14']);
});

test('moving both courses to spring replaces summer fees with one upper-tier fee', () => {
  planner();
  change('Residency for estimates', 'inState');
  add('6601');
  add('6515', '203205');
  click('Edit: CS 6515');
  place('203202', 'Move');
  expect(amounts()).toEqual(['$600.06', '$27.47', '$627.53']);
  expect(cost()).toHaveTextContent('1 of 1 semester priced');
  click('Edit: CS 6601');
  place('203205', 'Move');
  click('Edit: CS 6515');
  place('203205', 'Move');
  expect(amounts()).toEqual(['$546.66', '$19.00', '$565.66']);
  click('Edit: CS 6515');
  click('Remove course');
  expect(amounts()).toEqual(['$273.33', '$6.00', '$279.33']);
  click('Edit: CS 6601');
  click('Remove course');
  expect(amounts()).toEqual([]);
  expect(cost()).toHaveTextContent('Add a course');
});

test('a specific topics section is distinct from other courses with the same number', () => {
  planner();
  compare('CS 8803');
  expect(screen.queryByRole('button', { name: /^Add to / })).toBeNull();
  add('CS 8803 O08');
  expect(
    screen.getByRole('button', { name: 'Edit: CS 8803 O08' }),
  ).toBeVisible();
  expect(progress()[1]).toBe('Planned 3');
});

test('five practicum credits do not grant eligibility or count again under a different prefix', () => {
  planner();
  change('Program', 'cy');
  change('Residency for estimates', 'outOfCountry');
  add('CS 6727');
  expect(progress()).toEqual(['Completed 0', 'Planned 5', 'Remaining 27']);
  expect(screen.getByText('Estimated $1,627.92')).toBeVisible();
  expect(
    screen.getByText(/eight completed courses before the practicum/),
  ).toBeVisible();
  add('ECE 6727');
  expect(progress()[1]).toBe('Planned 5');
  expect(
    screen.getByText(/Possible overlap with .*No credit counted/),
  ).toBeVisible();
  expect(screen.getByText('Possible overlap · no total')).toBeVisible();
  fireEvent.click(screen.getByText('Program rules and sources'));
  expect(screen.getByText(/does not verify permits/)).toBeVisible();
});

test('a failed tuition load leaves a working plan', () => {
  planner(null);
  add('6515');
  expect(progress()[1]).toBe('Planned 3');
  expect(screen.getByText(/Tuition estimates are unavailable/)).toBeVisible();
  expect(screen.queryByText(/\$/)).toBeNull();
});

test('defaults use Georgia time even when the UTC month is already May', () => {
  expect(semesterChoices(new Date('2032-05-01T03:59Z'), null).initial).toBe(
    '203202',
  );
  expect(semesterChoices(new Date('2032-05-01T04:00Z'), null).initial).toBe(
    '203205',
  );
  expect(
    semesterChoices(new Date('2032-01-21T04:00Z'), syntheticSchedule).initial,
  ).toBe('203205');
});

test.each(['getItem', 'setItem'])(
  'denied %s retains edits in memory and offers retry',
  (method) => {
    const denied = jest
      .spyOn(Storage.prototype, method)
      .mockImplementation(() => {
        throw new DOMException('Denied');
      });
    const first = planner();
    add('6515');
    change('Program', 'cy');
    change('Program', 'cs');
    expect(progress()[1]).toBe('Planned 3');
    expect(screen.getByRole('alert')).toHaveTextContent('memory only');
    change('Residency for estimates', 'inState');
    expect(amounts()).toEqual(['$300.03', '$10.11', '$310.14']);
    denied.mockRestore();
    click('Retry saving');
    first.unmount();
    planner();
    expect(progress()[1]).toBe('Planned 3');
  },
);

test('recovers valid courses from damaged storage and preserves the original until confirmed', () => {
  const first = planner();
  add('6515');
  first.unmount();
  const key = localStorage.key(0);
  const stored = JSON.parse(localStorage.getItem(key));
  stored.plans.cs.items.push(
    null,
    { ...stored.plans.cs.items[0], term: '203209' },
    { ...stored.plans.cs.items[0], completed: true },
  );
  const damaged = JSON.stringify(stored);
  localStorage.setItem(key, damaged);
  const recovered = planner();
  expect(progress()).toEqual(['Completed 3', 'Planned 0', 'Remaining 27']);
  add('7641');
  expect(localStorage.getItem(key)).toBe(damaged);
  jest.spyOn(window, 'confirm').mockReturnValue(true);
  click('Save recovered plans');
  recovered.unmount();
  planner();
  expect(progress()).toEqual(['Completed 3', 'Planned 3', 'Remaining 24']);
  expect(screen.queryByRole('alert')).toBeNull();
});

test('malformed JSON and concurrent edits are not overwritten', () => {
  const first = planner();
  add('6515');
  first.unmount();
  const key = localStorage.key(0);
  localStorage.setItem(key, '{');
  const next = planner();
  add('7641');
  expect(localStorage.getItem(key)).toBe('{');
  next.unmount();
  localStorage.clear();
  planner();
  localStorage.setItem(key, 'different tab');
  add('6515');
  expect(screen.getByRole('alert')).toHaveTextContent('another tab');
  expect(localStorage.getItem(key)).toBe('different tab');
});

test('keyboard result navigation and dismissal preserve the timeline and focus', () => {
  planner();
  const search = screen.getByRole('searchbox', { name: 'Search courses' });
  change('Search courses', 'cs 8803');
  fireEvent.keyDown(search, { key: 'ArrowDown' });
  const list = within(screen.getByRole('list', { name: 'Matching courses' }));
  const [first, second] = list.getAllByRole('button', { name: /^CS 8803/ });
  expect(first).toHaveFocus();
  fireEvent.keyDown(first, { key: 'ArrowDown' });
  expect(second).toHaveFocus();
  fireEvent.keyDown(second, { key: 'ArrowUp' });
  expect(first).toHaveFocus();
  fireEvent.click(first);
  const comparison = screen.getByRole('heading', { name: /^Compare / });
  expect(comparison).toHaveFocus();
  fireEvent.keyDown(comparison, { key: 'Escape' });
  expect(search).toHaveFocus();
  expect(screen.queryByRole('heading', { name: /^Compare / })).toBeNull();
  expect(progress()[1]).toBe('Planned 0');
  add('CS 6265');
  const spring = within(screen.getByRole('region', { name: 'Spring 2032' }));
  expect(
    spring.getByText(
      'Information Security Lab: Reverse Engineering and Binary Exploitation',
    ),
  ).toBeVisible();
  click('Edit: CS 6265');
  fireEvent.keyDown(screen.getByRole('button', { name: /^Move to Summer/ }), {
    key: 'Escape',
  });
  expect(screen.getByRole('button', { name: 'Edit: CS 6265' })).toHaveFocus();
  expect(screen.queryByText('Remove course')).toBeNull();
  expect(screen.getByRole('heading', { name: 'Spring 2032' })).toBeVisible();
});

test('an exact course title can be added without reselecting it or hiding similar courses', () => {
  planner();
  change('Search courses', 'Machine Learning');
  const results = within(
    screen.getByRole('list', { name: 'Matching courses' }),
  );
  expect(
    results.getByRole('button', {
      name: /CS 7646 Machine Learning for Trading/,
    }),
  ).toBeVisible();
  fireEvent.keyDown(screen.getByLabelText('Search courses'), { key: 'Enter' });
  place('203205');
  expect(screen.getByRole('button', { name: 'Edit: CS 7641' })).toBeVisible();
});

test('a semester can be chosen first, then a missing requirement without silently enrolling', () => {
  planner();
  click('Edit courses');
  change('Plan year', '2032');
  click('Find courses for Fall 2032');
  expect(screen.getByLabelText('Search courses')).toHaveFocus();
  const filter = screen.getByLabelText('Missing requirement');
  fireEvent.change(filter, { target: { value: filter.options[1].value } });
  const results = within(
    screen.getByRole('list', { name: 'Matching courses' }),
  );
  fireEvent.click(
    results.getByRole('button', { name: /^CS 6515 Introduction/ }),
  );
  expect(
    screen.getByRole('heading', { name: /Compare CS 6515/ }),
  ).toHaveFocus();
  expect(screen.getByText('Choosing for Fall 2032')).toBeVisible();
  expect(progress()[1]).toBe('Planned 0');
  click('Cancel comparison');
  expect(screen.getByLabelText('Search courses')).toHaveFocus();
  expect(progress()[1]).toBe('Planned 0');
});

test('an off-calendar saved semester stays legible, unpriced and editable', () => {
  const first = planner();
  add('6515');
  first.unmount();
  const key = localStorage.key(0);
  const stored = JSON.parse(localStorage.getItem(key));
  stored.plans.cs.items[0].term = '209908';
  localStorage.setItem(key, JSON.stringify(stored));
  planner();
  change('Residency for estimates', 'inState');
  click('View Fall 2099: 1 planned');
  expect(screen.getByRole('heading', { name: 'Fall 2099' })).toHaveFocus();
  expect(screen.getByText('Estimate unavailable')).toBeVisible();
  click('Edit: CS 6515');
  expect(screen.getByLabelText('Plan year')).toHaveValue('2099');
  expect(screen.getByRole('button', { name: 'Already here' })).toBeDisabled();
  place('203202', 'Move');
  expect(screen.getByText('Estimated $310.14')).toBeVisible();
});

test('six-credit practicum, permit, waiver and print retain the selected plan', () => {
  const print = jest.spyOn(window, 'print').mockImplementation(() => {});
  planner();
  change('Program', 'a');
  change('Residency for estimates', 'inState');
  add('ISYE 6748');
  expect(progress()).toEqual(['Completed 0', 'Planned 6', 'Remaining 30']);
  expect(screen.getByText('Estimated $1,227.71')).toBeVisible();
  fireEvent.click(screen.getByText('Program rules and sources'));
  expect(screen.getByText(/standard plan excludes waivers/)).toBeVisible();
  expect(screen.getByText(/practicum needs a permit/)).toBeVisible();
  click('Print plan');
  expect(print).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('button', { name: 'Edit: ISYE 6748' })).toBeVisible();
});

test('compares all three semesters before committing a placement or a move, without pricing Fall', () => {
  planner(syntheticSchedule, { 'CS-6515': 16, 'CS-7641': 12.5 });
  change('Residency for estimates', 'inState');
  add('6515');
  compare('7641');
  const spring = screen.getByRole('region', { name: 'Spring 2032' });
  const summer = screen.getByRole('region', { name: 'Summer 2032' });
  const fall = screen.getByRole('region', { name: 'Fall 2032' });
  expect(spring).toHaveTextContent('Starts in January');
  expect(summer).toHaveTextContent('Starts in May');
  expect(fall).toHaveTextContent('Starts in August');
  expect(screen.queryByText(/Winter/)).toBeNull();
  expect(spring).toHaveTextContent('28.5 h/week');
  expect(spring).toHaveTextContent('3.5 h over target');
  expect(spring).toHaveTextContent('Estimated $627.53');
  expect(spring).toHaveTextContent('$317.39 more than now');
  expect(summer).toHaveTextContent('12.5 h/week');
  expect(summer).toHaveTextContent('Estimated $279.33');
  expect(summer).toHaveTextContent('Placed courses$589.47');
  expect(fall).toHaveTextContent('Estimate unavailable');
  expect(fall).toHaveTextContent('Plan subtotal$310.14');
  expect(fall).toHaveTextContent('Partial pricing: 1 of 2 terms');
  expect(fall).not.toHaveTextContent(/less than now|more than now/);
  expect(amounts()).toEqual(['$300.03', '$10.11', '$310.14']);
  expect(progress()[1]).toBe('Planned 3');
  click('Increase weekly target');
  expect(spring).toHaveTextContent('1.5 h free');
  click('Add to Summer 2032');
  click('Edit: CS 6515');
  expect(summer).toHaveTextContent('Placed courses$565.66');
  expect(summer).toHaveTextContent('$23.81 less than now');
  expect(amounts()).toEqual(['$573.36', '$16.11', '$589.47']);
  click('Move to Summer 2032');
  expect(amounts()).toEqual(['$546.66', '$19.00', '$565.66']);
  click('Undo');
  expect(amounts()).toEqual(['$573.36', '$16.11', '$589.47']);
  expect(spring).toHaveTextContent('CS 6515');
  expect(summer).toHaveTextContent('CS 7641');
});

test('shortlisting never enrolls, adding removes the bookmark and undo restores it', () => {
  planner(syntheticSchedule, { 'CS-6515': 16 });
  change('Residency for estimates', 'inState');
  change('Search courses', 'cs 8803 ga');
  click('Shortlist CS 6515');
  click('Shortlist (1)');
  expect(
    screen.getByRole('button', { name: 'Shortlist CS 6515' }),
  ).toHaveAttribute('aria-pressed', 'true');
  expect(progress()[1]).toBe('Planned 0');
  expect(amounts()).toEqual([]);
  fireEvent.keyDown(screen.getByLabelText('Search courses'), { key: 'Enter' });
  place('203202');
  expect(screen.getByRole('button', { name: 'Shortlist (0)' })).toBeVisible();
  click('Undo');
  expect(screen.getByRole('button', { name: 'Shortlist (1)' })).toBeVisible();
  expect(progress()[1]).toBe('Planned 0');
  expect(amounts()).toEqual([]);
  change('Program', 'cy');
  expect(screen.getByRole('button', { name: 'Shortlist (0)' })).toBeVisible();
});

test('unknown or incomplete workloads never claim a fit and target changes stay in bounds', () => {
  planner(syntheticSchedule, { 'CS-6515': 16 });
  add('6515');
  compare('7641');
  const spring = screen.getByRole('region', { name: 'Spring 2032' });
  const summer = screen.getByRole('region', { name: 'Summer 2032' });
  expect(spring).toHaveTextContent('At least 16 h/week');
  expect(spring).toHaveTextContent('Missing 1 average');
  expect(spring).not.toHaveTextContent('h free');
  expect(summer).toHaveTextContent('Hours unknown');
  expect(summer).not.toHaveTextContent('h free');
  change('Weekly target', '169');
  fireEvent.blur(screen.getByLabelText('Weekly target'));
  expect(screen.getByLabelText('Weekly target')).toHaveValue(25);
  change('Weekly target', '1');
  fireEvent.blur(screen.getByLabelText('Weekly target'));
  expect(
    screen.getByRole('button', { name: 'Decrease weekly target' }),
  ).toBeDisabled();
  click('Cancel comparison');
  expect(spring).toHaveTextContent('15 h over target');
  click('Next year');
  expect(screen.getByLabelText('Plan year')).toHaveValue('2033');
  expect(
    screen.getByRole('button', { name: 'Edit Spring 2032' }),
  ).toHaveTextContent('Introduction to Graduate Algorithms');
  click('Previous year');
  expect(screen.getByRole('region', { name: 'Spring 2032' })).toHaveTextContent(
    'CS 6515',
  );
});

test('dragging a tile previews only source and destination lanes, restores focus and undoes in one step', () => {
  planner(syntheticSchedule, { 'CS-6515': 16, 'CS-6210': 18 });
  add('6210', '203208');
  add('6515');
  const { spring, summer, fall } = layoutBoard();
  expect(
    screen.getByText('Drag the handle or select a course to move it.'),
  ).toBeVisible();
  expect(tileOrder(spring)).toEqual(['CS 6515']);
  expect(tileOrder(fall)).toEqual(['CS 6210']);
  const handle = within(spring).getByRole('button', { name: 'Move CS 6515' });
  startPointerDrag(handle, 80, 60);
  movePointer(80, 260);
  expect(summer).toHaveAttribute('data-drop-target', 'true');
  expect(summer).toHaveTextContent('Drop CS 6515 here');
  expect(within(summer).getByText('No courses yet')).toBeVisible();
  expect(summer).toHaveTextContent('16 h/week');
  expect(summer).toHaveTextContent('9 h free');
  expect(within(spring).getByText('0 h/week')).toBeVisible();
  expect(within(spring).queryByText('16 h/week')).toBeNull();
  expect(within(fall).getByText('18 h/week')).toBeVisible();
  expect(within(fall).queryByText('34 h/week')).toBeNull();
  expect(fall).toHaveTextContent('7 h free');
  endPointerDrag(80, 260);
  expect(tileOrder(spring)).toEqual([]);
  expect(tileOrder(summer)).toEqual(['CS 6515']);
  expect(tileOrder(fall)).toEqual(['CS 6210']);
  expect(summer).not.toHaveAttribute('data-drop-target');
  expect(screen.getByRole('status')).toHaveTextContent(
    'Moved CS 6515 to Summer 2032.',
  );
  expect(
    within(summer).getByRole('button', { name: 'Move CS 6515' }),
  ).toHaveFocus();
  click('Undo');
  expect(tileOrder(spring)).toEqual(['CS 6515']);
  expect(tileOrder(summer)).toEqual([]);
  expect(tileOrder(fall)).toEqual(['CS 6210']);
  expect(screen.getByRole('status')).toHaveTextContent('Last change undone.');
});

test('dragging within a semester orders tiles and keyboard arrows reorder and persist across reload', () => {
  const first = planner();
  add('6515');
  add('6601');
  const { spring } = layoutBoard();
  expect(tileOrder(spring)).toEqual(['CS 6515', 'CS 6601']);
  const second = within(spring).getByRole('button', { name: 'Move CS 6601' });
  startPointerDrag(second, 80, 130);
  movePointer(80, 50);
  expect(spring).toHaveTextContent('Drop CS 6601 here');
  endPointerDrag(80, 50);
  expect(tileOrder(spring)).toEqual(['CS 6601', 'CS 6515']);
  expect(screen.getByRole('status')).toHaveTextContent(
    'Moved CS 6601 within Spring 2032.',
  );
  expect(
    within(spring).getByRole('button', { name: 'Move CS 6601' }),
  ).toHaveFocus();
  fireEvent.keyDown(
    within(spring).getByRole('button', { name: 'Move CS 6515' }),
    { key: 'ArrowUp' },
  );
  expect(tileOrder(spring)).toEqual(['CS 6515', 'CS 6601']);
  expect(screen.getByRole('status')).toHaveTextContent(
    'Moved CS 6515 up in Spring 2032.',
  );
  expect(
    within(spring).getByRole('button', { name: 'Move CS 6515' }),
  ).toHaveFocus();
  first.unmount();
  planner();
  click('Edit courses');
  expect(
    tileOrder(screen.getByRole('region', { name: 'Spring 2032' })),
  ).toEqual(['CS 6515', 'CS 6601']);
});

test('cancels same-place, final outside release and Escape drops without creating an undo step', () => {
  const first = planner();
  add('6515');
  const { spring } = layoutBoard();
  const handle = () =>
    within(spring).getByRole('button', { name: 'Move CS 6515' });
  startPointerDrag(handle(), 80, 60);
  movePointer(80, 80);
  expect(spring).toHaveTextContent('Same place');
  endPointerDrag(80, 80);
  expect(tileOrder(spring)).toEqual(['CS 6515']);
  expect(
    screen.getByText('No change: CS 6515 stays in Spring 2032.'),
  ).toBeInTheDocument();
  expect(
    within(spring).getByRole('button', { name: 'Move CS 6515' }),
  ).toHaveFocus();
  expect(screen.getByRole('status')).toHaveTextContent(
    'Added CS 6515 to Spring 2032.',
  );
  click('Undo');
  expect(tileOrder(spring)).toEqual([]);
  expect(screen.getByRole('status')).toHaveTextContent('Last change undone.');
  first.unmount();
  jest.restoreAllMocks();

  const second = planner();
  add('6515');
  const outside = layoutBoard();
  startPointerDrag(
    within(outside.spring).getByRole('button', { name: 'Move CS 6515' }),
    80,
    60,
  );
  movePointer(80, 260);
  expect(outside.summer).toHaveAttribute('data-drop-target', 'true');
  endPointerDrag(80, 700);
  expect(tileOrder(outside.spring)).toEqual(['CS 6515']);
  expect(tileOrder(outside.summer)).toEqual([]);
  expect(outside.summer).not.toHaveAttribute('data-drop-target');
  expect(screen.getByText('Move cancelled.')).toBeInTheDocument();
  expect(
    within(outside.spring).getByRole('button', { name: 'Move CS 6515' }),
  ).toHaveFocus();
  expect(screen.getByRole('status')).toHaveTextContent(
    'Added CS 6515 to Spring 2032.',
  );
  click('Undo');
  expect(tileOrder(outside.spring)).toEqual([]);
  second.unmount();
  jest.restoreAllMocks();

  planner();
  add('6515');
  const escapeBoard = layoutBoard();
  startPointerDrag(
    within(escapeBoard.spring).getByRole('button', { name: 'Move CS 6515' }),
    80,
    60,
  );
  movePointer(80, 260);
  expect(escapeBoard.summer).toHaveAttribute('data-drop-target', 'true');
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(escapeBoard.summer).not.toHaveAttribute('data-drop-target');
  expect(screen.getByText('Move cancelled.')).toBeInTheDocument();
  expect(tileOrder(escapeBoard.spring)).toEqual(['CS 6515']);
  expect(
    within(escapeBoard.spring).getByRole('button', { name: 'Move CS 6515' }),
  ).toHaveFocus();
  click('Undo');
  expect(tileOrder(escapeBoard.spring)).toEqual([]);
});

test('cancels pointercancel and window blur without leaving a drag active', () => {
  planner();
  add('6515');
  const { spring, summer } = layoutBoard();
  const handle = () =>
    within(spring).getByRole('button', { name: 'Move CS 6515' });
  startPointerDrag(handle(), 80, 60);
  movePointer(80, 260);
  expect(summer).toHaveAttribute('data-drop-target', 'true');
  fireEvent.pointerCancel(window, { pointerId: 1 });
  expect(summer).not.toHaveAttribute('data-drop-target');
  expect(screen.getByText('Move cancelled.')).toBeInTheDocument();
  expect(tileOrder(spring)).toEqual(['CS 6515']);
  expect(handle()).toHaveFocus();

  startPointerDrag(handle(), 80, 60);
  movePointer(80, 260);
  expect(summer).toHaveAttribute('data-drop-target', 'true');
  fireEvent.blur(window);
  expect(summer).not.toHaveAttribute('data-drop-target');
  expect(screen.getByText('Move cancelled.')).toBeInTheDocument();
  expect(tileOrder(spring)).toEqual(['CS 6515']);
  expect(handle()).toHaveFocus();
});

test('auto-scrolls bounded at the viewport edge on a tall mobile board and cleans up frames', () => {
  planner(syntheticSchedule, { 'CS-6515': 16 });
  add('6515');
  let scrollY = 0;
  const board = layoutBoard({
    laneHeight: 800,
    scrollOffset: () => scrollY,
  });
  const scrollDescriptor = Object.getOwnPropertyDescriptor(window, 'scrollY');
  Object.defineProperty(window, 'scrollY', {
    configurable: true,
    get: () => scrollY,
  });
  const scrollBy = jest
    .spyOn(window, 'scrollBy')
    .mockImplementation((_x, value) => {
      scrollY = Math.max(0, Math.min(800, scrollY + Number(value)));
    });
  const originalRaf = window.requestAnimationFrame;
  const originalCancel = window.cancelAnimationFrame;
  const frames = [];
  const cancelFrame = jest.fn();
  window.requestAnimationFrame = (callback) => {
    frames.push(callback);
    return frames.length;
  };
  window.cancelAnimationFrame = cancelFrame;
  try {
    const handle = within(board.spring).getByRole('button', {
      name: 'Move CS 6515',
    });
    startPointerDrag(handle, 80, 60);
    movePointer(80, 740);
    expect(frames.length).toBeGreaterThan(0);
    for (let step = 0; step < 100 && frames.length; step += 1) {
      const frame = frames.shift();
      act(() => frame(0));
      if (board.summer.getAttribute('data-drop-target') === 'true') break;
    }
    expect(
      scrollBy.mock.calls.every(([, value]) => value > 0 && value <= 18),
    ).toBe(true);
    expect(scrollY).toBeGreaterThan(0);
    expect(board.summer).toHaveAttribute('data-drop-target', 'true');
    endPointerDrag(80, 740);
    expect(cancelFrame).toHaveBeenCalled();
    expect(tileOrder(board.summer)).toEqual(['CS 6515']);
    expect(
      within(board.summer).getByRole('button', { name: 'Move CS 6515' }),
    ).toHaveFocus();
  } finally {
    window.requestAnimationFrame = originalRaf;
    window.cancelAnimationFrame = originalCancel;
    if (scrollDescriptor)
      Object.defineProperty(window, 'scrollY', scrollDescriptor);
    else delete window.scrollY;
  }
});

test('shows the move cue only when there are tiles to move', () => {
  planner();
  click('Edit courses');
  expect(
    screen.queryByText('Drag the handle or select a course to move it.'),
  ).toBeNull();
  add('6515');
  expect(
    screen.getByText('Drag the handle or select a course to move it.'),
  ).toBeVisible();
  click('Move CS 6515');
  expect(
    screen.queryByText('Drag the handle or select a course to move it.'),
  ).toBeNull();
});

test('tap and keyboard selection support non-drag placement and within-term reorder', () => {
  planner();
  add('6515');
  add('6601');
  const spring = () => screen.getByRole('region', { name: 'Spring 2032' });
  fireEvent.click(within(spring()).getByRole('button', { name: /^CS 6601/ }));
  expect(
    screen.getByRole('heading', { name: /Compare CS 6601/ }),
  ).toHaveFocus();
  expect(
    screen.getByRole('button', { name: 'Move to Summer 2032' }),
  ).toBeVisible();
  click('Move CS 6601 up in Spring 2032');
  expect(screen.getByRole('status')).toHaveTextContent(
    'Moved CS 6601 up in Spring 2032.',
  );
  expect(
    screen.getByRole('heading', { name: /Compare CS 6601/ }),
  ).toHaveFocus();
  expect(
    screen.getByRole('button', { name: 'Move CS 6601 up in Spring 2032' }),
  ).toBeDisabled();
  click('Cancel comparison');
  expect(tileOrder(spring())).toEqual(['CS 6601', 'CS 6515']);
  click('Move CS 6515');
  expect(
    screen.getByRole('heading', { name: /Compare CS 6515/ }),
  ).toHaveFocus();
  click('Move to Summer 2032');
  expect(screen.getByRole('status')).toHaveTextContent(
    'Moved CS 6515 to Summer 2032.',
  );
  expect(tileOrder(spring())).toEqual(['CS 6601']);
  expect(
    tileOrder(screen.getByRole('region', { name: 'Summer 2032' })),
  ).toEqual(['CS 6515']);
});

test('rejects pointer preview and release outside every viewport edge', () => {
  planner(syntheticSchedule, { 'CS-6515': 16 });
  add('6515');
  const { spring, summer, fall } = layoutBoard({ laneHeight: 400 });
  const restoreViewport = setViewportSize(640, 600);
  try {
    const handle = within(spring).getByRole('button', {
      name: 'Move CS 6515',
    });
    for (const [x, y] of [
      [-1, 450],
      [640, 450],
      [80, -1],
      [80, 600],
    ]) {
      startPointerDrag(handle, 80, 60);
      movePointer(80, 450);
      expect(summer).toHaveAttribute('data-drop-target', 'true');
      movePointer(x, y);
      expect(summer).not.toHaveAttribute('data-drop-target');
      expect(spring).not.toHaveAttribute('data-drop-target');
      expect(fall).not.toHaveAttribute('data-drop-target');
      expect(within(spring).getByText('16 h/week')).toBeVisible();
      endPointerDrag(x, y);
      expect(tileOrder(spring)).toEqual(['CS 6515']);
      expect(tileOrder(summer)).toEqual([]);
      expect(tileOrder(fall)).toEqual([]);
    }
    startPointerDrag(handle, 80, 60);
    movePointer(80, 450);
    expect(summer).toHaveAttribute('data-drop-target', 'true');
    endPointerDrag(80, 830);
    expect(tileOrder(spring)).toEqual(['CS 6515']);
    expect(tileOrder(summer)).toEqual([]);
    expect(tileOrder(fall)).toEqual([]);
    expect(screen.getByText('Move cancelled.')).toBeInTheDocument();
  } finally {
    restoreViewport();
  }
});

test('clears hover and edge scrolling when the pointer exits the viewport and retargets on reentry', () => {
  planner(syntheticSchedule, { 'CS-6515': 16 });
  add('6515');
  const board = layoutBoard({ laneHeight: 400 });
  const restoreViewport = setViewportSize(640, 600);
  const originalRaf = window.requestAnimationFrame;
  const originalCancel = window.cancelAnimationFrame;
  const frames = new Map();
  let nextFrame = 1;
  window.requestAnimationFrame = (callback) => {
    const id = nextFrame;
    nextFrame += 1;
    frames.set(id, callback);
    return id;
  };
  const cancelFrame = jest.fn((id) => frames.delete(id));
  window.cancelAnimationFrame = cancelFrame;
  try {
    const handle = within(board.spring).getByRole('button', {
      name: 'Move CS 6515',
    });
    startPointerDrag(handle, 80, 60);
    movePointer(80, 560);
    expect(board.summer).toHaveAttribute('data-drop-target', 'true');
    expect(frames.size).toBe(1);
    movePointer(80, 600);
    expect(board.summer).not.toHaveAttribute('data-drop-target');
    expect(cancelFrame).toHaveBeenCalled();
    expect(frames.size).toBe(0);
    movePointer(80, 560);
    expect(board.summer).toHaveAttribute('data-drop-target', 'true');
    expect(frames.size).toBe(1);
    endPointerDrag(80, 600);
    expect(board.summer).not.toHaveAttribute('data-drop-target');
    expect(frames.size).toBe(0);
  } finally {
    window.requestAnimationFrame = originalRaf;
    window.cancelAnimationFrame = originalCancel;
    restoreViewport();
  }
});

test('Escape while pressed ignores the trailing grip click after a timer turn and keeps Undo', () => {
  planner();
  add('6515');
  const { spring, summer } = layoutBoard();
  const handle = within(spring).getByRole('button', { name: 'Move CS 6515' });
  jest.useFakeTimers();
  try {
    startPointerDrag(handle, 80, 60);
    movePointer(80, 260);
    expect(summer).toHaveAttribute('data-drop-target', 'true');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(summer).not.toHaveAttribute('data-drop-target');
    act(() => {
      jest.advanceTimersByTime(100);
    });
    endPointerDrag(80, 260);
    pointerClick(handle, { pointerId: 1, x: 80, y: 260 });
    expect(screen.queryByRole('heading', { name: /^Compare / })).toBeNull();
    expect(tileOrder(spring)).toEqual(['CS 6515']);
    expect(screen.getByRole('status')).toHaveTextContent(
      'Added CS 6515 to Spring 2032.',
    );
    click('Undo');
    expect(tileOrder(spring)).toEqual([]);
    expect(screen.getByRole('status')).toHaveTextContent('Last change undone.');
  } finally {
    jest.useRealTimers();
  }
});

test('later intentional grip click works after an Escape release without a click', () => {
  planner();
  add('6515');
  const { spring } = layoutBoard();
  const handle = within(spring).getByRole('button', { name: 'Move CS 6515' });
  startPointerDrag(handle, 80, 60);
  movePointer(80, 260);
  fireEvent.keyDown(window, { key: 'Escape' });
  endPointerDrag(80, 260);
  startPointerDrag(handle, 80, 60);
  endPointerDrag(80, 60);
  pointerClick(handle, { pointerId: 1, x: 80, y: 60 });
  expect(
    screen.getByRole('heading', { name: /Compare CS 6515/ }),
  ).toHaveFocus();
});

test('matches a trailing no-ID mouse click without swallowing a later intentional grip click', () => {
  planner();
  add('6515');
  const { spring } = layoutBoard();
  const handle = within(spring).getByRole('button', { name: 'Move CS 6515' });
  startPointerDrag(handle, 80, 60);
  movePointer(80, 260);
  fireEvent.keyDown(window, { key: 'Escape' });
  endPointerDrag(80, 260);
  pointerClick(handle, { pointerId: null, x: 80, y: 260 });
  expect(screen.queryByRole('heading', { name: /^Compare / })).toBeNull();
  startPointerDrag(handle, 80, 60);
  endPointerDrag(80, 60);
  pointerClick(handle, { pointerId: null, x: 80, y: 60 });
  expect(
    screen.getByRole('heading', { name: /Compare CS 6515/ }),
  ).toHaveFocus();
});

test('another pointer click works while a cancelled pointer waits for its trailing click', () => {
  planner();
  add('6515');
  const { spring } = layoutBoard();
  const handle = within(spring).getByRole('button', { name: 'Move CS 6515' });
  startPointerDrag(handle, 80, 60);
  movePointer(80, 260);
  fireEvent.keyDown(window, { key: 'Escape' });
  endPointerDrag(80, 260);
  pointerClick(handle, { pointerId: 2, x: 80, y: 260 });
  expect(
    screen.getByRole('heading', { name: /Compare CS 6515/ }),
  ).toHaveFocus();
});

test('keyboard activation is not swallowed by a pending cancelled pointer release', () => {
  planner();
  add('6515');
  const { spring } = layoutBoard();
  const handle = within(spring).getByRole('button', { name: 'Move CS 6515' });
  startPointerDrag(handle, 80, 60);
  movePointer(80, 260);
  fireEvent.keyDown(window, { key: 'Escape' });
  endPointerDrag(80, 260);
  fireEvent.click(handle);
  expect(
    screen.getByRole('heading', { name: /Compare CS 6515/ }),
  ).toHaveFocus();
});

test('pointercancel, blur and unmount clear gesture state without stuck suppression', () => {
  const view = planner();
  add('6515');
  const { spring, summer } = layoutBoard();
  const handle = () =>
    within(spring).getByRole('button', { name: 'Move CS 6515' });
  startPointerDrag(handle(), 80, 60);
  movePointer(80, 260);
  fireEvent.pointerCancel(window, { pointerId: 1 });
  expect(summer).not.toHaveAttribute('data-drop-target');
  pointerClick(handle(), { pointerId: 1, x: 423, y: 362 });
  expect(
    screen.getByRole('heading', { name: /Compare CS 6515/ }),
  ).toHaveFocus();
  click('Cancel comparison');

  startPointerDrag(handle(), 80, 60);
  movePointer(80, 260);
  fireEvent.blur(window);
  expect(summer).not.toHaveAttribute('data-drop-target');
  pointerClick(handle(), { pointerId: 2, x: 423, y: 362 });
  expect(
    screen.getByRole('heading', { name: /Compare CS 6515/ }),
  ).toHaveFocus();
  click('Cancel comparison');

  startPointerDrag(handle(), 80, 60);
  movePointer(80, 260);
  fireEvent.keyDown(window, { key: 'Escape' });
  view.unmount();
  expect(() => endPointerDrag(80, 260)).not.toThrow();
});

test('freezes workload meter scale while dragging and marks target overflow', () => {
  planner(syntheticSchedule, {
    'CS-6515': 16,
    'CS-7641': 22,
    'CS-6601': 15,
  });
  add('7641', '203205');
  add('6601', '203208');
  add('6515');
  const { spring, summer, fall } = layoutBoard();
  expect(
    workloadMeter(fall, '15 h/week').querySelector('span').style.width,
  ).toBe('50%');
  const handle = within(spring).getByRole('button', { name: 'Move CS 6515' });
  startPointerDrag(handle, 80, 60);
  movePointer(80, 260);
  expect(summer).toHaveTextContent('38 h/week');
  expect(summer).toHaveTextContent('13 h over target');
  expect(fall).toHaveTextContent('15 h/week');
  expect(fall).toHaveTextContent('10 h free');
  expect(
    workloadMeter(fall, '15 h/week').querySelector('span').style.width,
  ).toBe('50%');
  const targetMeter = workloadMeter(summer, '38 h/week');
  expect(targetMeter.querySelector('span').style.width).toBe('100%');
  expect(targetMeter).toHaveAttribute('data-overflow', 'true');
  expect(parseFloat(targetMeter.querySelector('i').style.left)).toBeCloseTo(
    83.3333,
    2,
  );
  endPointerDrag(80, 700);
  expect(tileOrder(spring)).toEqual(['CS 6515']);
  expect(tileOrder(summer)).toEqual(['CS 7641']);
});

test('freezes cost meter denominator while dragging and marks projected overflow', () => {
  const fallTerm = {
    ...syntheticSchedule.terms.find(({ term }) => term === '203205'),
    term: '203208',
  };
  const schedule = {
    ...syntheticSchedule,
    terms: [...syntheticSchedule.terms, fallTerm],
  };
  planner(schedule);
  change('Residency for estimates', 'inState');
  add('6601');
  add('6515', '203205');
  add('7641', '203208');
  const { spring, summer, fall } = layoutBoard();
  const fallCost = costMeter(fall);
  const fallCostWidth = fallCost.querySelector('span').style.width;
  expect(fallCostWidth).not.toBe('');
  const handle = within(summer).getByRole('button', { name: 'Move CS 6515' });
  startPointerDrag(handle, 80, 260);
  movePointer(80, 150);
  expect(spring).toHaveTextContent('Estimated $627.53');
  expect(fall).toHaveTextContent('Estimated $279.33');
  expect(costMeter(fall).querySelector('span').style.width).toBe(fallCostWidth);
  const targetCost = costMeter(spring);
  expect(targetCost.querySelector('span').style.width).toBe('100%');
  expect(targetCost).toHaveAttribute('data-overflow', 'true');
  expect(document.body).not.toHaveTextContent('NaN');
  endPointerDrag(80, 700);
});

function selectCourses(region = 'Semester plan') {
  const button = within(screen.getByRole('region', { name: region })).getByRole(
    'button',
    { name: 'Select courses' },
  );
  fireEvent.click(button);
  return button;
}

test('mixes nonadjacent tiles with hidden picks, previews each lane and commits the release gap once', () => {
  planner(syntheticSchedule, {
    'CS-6515': 16,
    'CS-6601': 12,
    'CS-6210': 18,
    'CS-6250': 9,
    'CS-6300': 10,
  });
  change('Residency for estimates', 'inState');
  add('6210', '203208');
  add('6515');
  click('Mark complete: CS 6515');
  add('CS 6250');
  add('6601');
  add('6300', '203205');
  const { spring, summer, fall } = layoutBoard();
  const before = localStorage.getItem(guestKey);
  selectCourses();
  for (const [region, name] of [
    [fall, /^CS 6210/],
    [spring, /^CS 6601/],
    [spring, /^CS 6515/],
  ]) {
    fireEvent.click(within(region).getByRole('button', { name }));
  }
  compare('7641');
  change('Search courses', 'no results');
  const handle = screen.getByRole('button', {
    name: 'Move 4 selected with CS 6601',
  });
  startPointerDrag(handle, 80, 180);
  movePointer(80, 320);
  expect(spring).toHaveTextContent('9 h/week');
  expect(fall).toHaveTextContent('0 h/week');
  expect(summer).toHaveTextContent('15 credits');
  expect(summer).toHaveTextContent('At least 56 h/week');
  expect(summer).toHaveTextContent('Missing 1 average');
  expect(summer).toHaveTextContent('Estimated $1,385.65');
  expect(summer.querySelector('[data-drop-after]')).toHaveTextContent(
    'CS 6300',
  );
  expect(localStorage.getItem(guestKey)).toBe(before);
  endPointerDrag(80, 225);
  endPointerDrag(80, 320);
  expect(tileOrder(spring)).toEqual(['CS 6250']);
  expect(tileOrder(summer)).toEqual([
    'CS 6515',
    'CS 6601',
    'CS 6210',
    'CS 7641',
    'CS 6300',
  ]);
  expect(tileOrder(fall)).toEqual([]);
  expect(screen.getByRole('button', { name: 'Move CS 6601' })).toHaveFocus();
  expect(
    within(summer).getByRole('button', { name: 'Undo completion: CS 6515' }),
  ).toBeVisible();
  click('Undo');
  expect(localStorage.getItem(guestKey)).toBe(before);
});

test('drags hidden Shortlist and Explore picks onto an empty board without losing bookmarks on Undo', () => {
  planner();
  change('Search courses', '6515');
  click('Shortlist CS 6515');
  click('Shortlist (1)');
  selectCourses('Explore courses');
  change('Plan year', '2032');
  compare('6515');
  click('Shortlist (1)');
  compare('CS 6250');
  change('Missing requirement', 'algorithms');
  change('Search courses', 'no match');
  const { summer } = layoutBoard();
  const grip = screen.getByRole('button', { name: 'Drag 2 selected courses' });
  startPointerDrag(grip, 85, 600);
  movePointer(85, 240);
  expect(summer).toHaveTextContent('Hours unknown');
  expect(summer).toHaveTextContent('Drop 2 here');
  endPointerDrag(85, 240);
  expect(tileOrder(summer)).toEqual(['CS 6515', 'CS 6250']);
  expect(screen.getByRole('button', { name: 'Shortlist (0)' })).toBeVisible();
  click('Undo');
  expect(tileOrder(summer)).toEqual([]);
  expect(screen.getByRole('button', { name: 'Shortlist (1)' })).toBeVisible();
});

test('chooses an exact remaining gap without dragging and resets picks on reload', async () => {
  const view = planner();
  add('CS 6250');
  add('6210');
  selectCourses('Explore courses');
  compare('6515');
  compare('6601');
  click('Place');
  await screen.findByRole('dialog', { name: 'Place selected courses' });
  click('Cancel');
  expect(screen.getByRole('button', { name: 'Place' })).toHaveFocus();
  click('Place');
  await screen.findByRole('dialog', { name: 'Place selected courses' });
  change('Destination semester', '203202');
  const position = screen.getByRole('combobox', { name: 'Position' });
  change('Position', 'CS-6210');
  expect(position).toHaveDisplayValue('Before CS 6210');
  expect(position).toHaveAccessibleDescription('Advanced Operating Systems');
  change('Position', '');
  expect(position).toHaveDisplayValue('At the end');
  expect(position).not.toHaveAccessibleDescription();
  change('Position', 'CS-6210');
  change('Destination semester', '203205');
  expect(position).toHaveDisplayValue('First in semester');
  expect(position).not.toHaveAccessibleDescription();
  expect(
    within(screen.getByRole('dialog')).queryByText(
      'Advanced Operating Systems',
    ),
  ).toBeNull();
  change('Destination semester', '203202');
  change('Position', 'CS-6210');
  click('Place in Spring 2032');
  const { spring } = layoutBoard();
  expect(tileOrder(spring)).toEqual([
    'CS 6250',
    'CS 6515',
    'CS 6601',
    'CS 6210',
  ]);
  expect(screen.getByRole('button', { name: 'Move CS 6515' })).toHaveFocus();
  selectCourses();
  compare('7641');
  view.unmount();
  planner();
  click('Edit courses');
  expect(screen.queryByRole('button', { name: 'Place' })).toBeNull();
  expect(
    tileOrder(screen.getByRole('region', { name: 'Spring 2032' })),
  ).toEqual(['CS 6250', 'CS 6515', 'CS 6601', 'CS 6210']);
});

test('rejects cancelled, unchanged and stale group drops without replacing Undo', () => {
  const view = planner();
  add('6515');
  add('6601');
  const { summer } = layoutBoard();
  const before = localStorage.getItem(guestKey);
  const opener = selectCourses();
  compare('6601');
  compare('6515');
  const grip = screen.getByRole('button', { name: 'Drag 2 selected courses' });
  startPointerDrag(grip, 80, 600);
  movePointer(80, 75);
  endPointerDrag(80, 75);
  expect(screen.getByText('No change in Spring 2032.')).toBeVisible();
  for (const cancel of [
    () => fireEvent.keyDown(grip, { key: 'Escape' }),
    () => fireEvent.blur(window),
    () => fireEvent.pointerCancel(window, { pointerId: 1 }),
    () => fireEvent.pointerDown(grip, { pointerId: 2, button: 0 }),
  ]) {
    startPointerDrag(grip, 80, 600);
    movePointer(80, 260);
    expect(summer).toHaveAttribute('data-drop-target');
    cancel();
    endPointerDrag(80, 260);
    expect(summer).not.toHaveAttribute('data-drop-target');
    expect(localStorage.getItem(guestKey)).toBe(before);
  }
  startPointerDrag(grip, 80, 600);
  movePointer(80, 260);
  endPointerDrag(-1, 260);
  expect(localStorage.getItem(guestKey)).toBe(before);
  click('Clear');
  expect(opener).toHaveFocus();
  selectCourses();
  compare('6515');
  compare('6601');
  startPointerDrag(
    screen.getByRole('button', { name: 'Drag 2 selected courses' }),
    80,
    600,
  );
  movePointer(80, 260);
  click('Next year');
  endPointerDrag(80, 260);
  expect(localStorage.getItem(guestKey)).toBe(before);
  expect(screen.getByRole('button', { name: 'Place' })).toBeEnabled();
  click('Previous year');
  click('Undo');
  expect(
    tileOrder(screen.getByRole('region', { name: 'Spring 2032' })),
  ).toEqual(['CS 6515']);
  selectCourses();
  compare('6515');
  compare('6210');
  startPointerDrag(
    screen.getByRole('button', { name: 'Drag 2 selected courses' }),
    80,
    600,
  );
  movePointer(80, 260);
  const prior = localStorage.getItem(guestKey);
  view.unmount();
  endPointerDrag(80, 260);
  expect(localStorage.getItem(guestKey)).toBe(prior);
});

test('an interrupted pick does not cross a program change or a read-only link', () => {
  planner();
  selectCourses('Explore courses');
  compare('6515');
  change('Program', 'a');
  expect(screen.queryByRole('button', { name: 'Place' })).toBeNull();
  change('Program', 'cs');
  selectCourses('Explore courses');
  compare('6515');
  window.history.replaceState(
    null,
    '',
    '/planner#plan=v1.cs.ai.1.202702~CS-6515',
  );
  fireEvent(window, new HashChangeEvent('hashchange'));
  expect(screen.queryByRole('button', { name: 'Place' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Select courses' })).toBeNull();
  expect(
    screen.getByRole('button', { name: 'Make a copy on this device' }),
  ).toBeVisible();
});

test('working backward from the last semester preserves the start through moves, Undo and reload', () => {
  jest.useFakeTimers().setSystemTime(new Date('2026-10-01T12:00Z'));
  try {
    const view = planner(null);
    const start = () => screen.getByLabelText('Starting semester');
    const overview = () =>
      screen.getByRole('region', { name: 'Program timeline' });
    expect(start()).toHaveValue('202608');
    expect(overview()).toHaveTextContent('Estimated finish: Fall 2029');
    expect(localStorage.getItem(guestKey)).toBeNull();
    click('View Fall 2029: 1 to place');
    compare('6515');
    click('Add to Fall 2029');
    expect(start()).toHaveValue('202608');
    expect(overview()).toHaveTextContent('Estimated finish: Fall 2029');
    click('Edit: CS 6515');
    place('202805', 'Move');
    expect(start()).toHaveValue('202608');
    click('Undo');
    expect(start()).toHaveValue('202608');
    view.unmount();
    planner(null);
    expect(start()).toHaveValue('202608');
    expect(overview()).toHaveTextContent('Estimated finish: Fall 2029');
    expect(
      screen.getByRole('button', { name: 'View Fall 2029: 1 planned' }),
    ).toBeEnabled();
    click('View Fall 2029: 1 planned');
    click('Edit: CS 6515');
    place('202702', 'Move');
    expect(start()).toHaveValue('202608');
  } finally {
    jest.useRealTimers();
  }
});

test('infers the earliest legacy semester without writing, then preserves it when moving the first course', () => {
  const legacy = JSON.stringify({
    active: 'cs',
    plans: {
      cs: {
        program: 'cs',
        track: 'ai',
        items: [
          { courseId: 'CS-6200', term: '203308', completed: false },
          { courseId: 'CS-6250', term: '203205', completed: false },
        ],
      },
      a: { program: 'a', track: 'tools', items: [] },
      cy: { program: 'cy', track: 'security', items: [] },
    },
  });
  localStorage.setItem(guestKey, legacy);
  const view = planner();
  expect(screen.getByLabelText('Starting semester')).toHaveValue('203205');
  expect(localStorage.getItem(guestKey)).toBe(legacy);
  click('Edit courses');
  click('Edit: CS 6250');
  place('203402', 'Move');
  expect(screen.getByLabelText('Starting semester')).toHaveValue('203205');
  click('Undo');
  expect(localStorage.getItem(guestKey)).toBe(legacy);
  click('View Summer 2032: 1 planned');
  click('Edit: CS 6250');
  place('203402', 'Move');
  view.unmount();
  planner();
  expect(screen.getByLabelText('Starting semester')).toHaveValue('203205');
  change('Starting semester', '203108');
  click('View Fall 2033: 1 planned');
  click('Edit: CS 6200');
  place('203505', 'Move');
  expect(screen.getByLabelText('Starting semester')).toHaveValue('203108');
});

test('skips recurring summers and whole years beyond six years, with Undo and reload', async () => {
  const view = planner();
  change('Starting semester', '203202');
  const finish = (label) =>
    screen.getByRole('heading', { name: `Estimated finish: ${label}` });
  const summers = () => screen.getByRole('switch', { name: 'Skip summers' });
  const pause = async (year) => {
    click(`Edit ${year}`);
    const dialog = await screen.findByRole('dialog', { name: String(year) });
    fireEvent.click(
      within(dialog).getByRole('button', {
        name: new RegExp(`Take ${year} off`),
      }),
    );
  };

  expect(finish('Spring 2035')).toBeVisible();
  fireEvent.click(summers());
  expect(finish('Fall 2036')).toBeVisible();
  await pause(2034);
  expect(finish('Fall 2037')).toBeVisible();
  expect(
    screen.getByRole('button', { name: 'Full year off, 2034' }),
  ).toBeEnabled();
  expect(screen.queryByRole('button', { name: /^View \w+ 2034:/ })).toBeNull();
  await pause(2035);
  expect(finish('Fall 2038')).toBeVisible();
  expect(screen.getByRole('link', { name: /six-year/ })).toBeVisible();
  click('Undo');
  expect(finish('Fall 2037')).toBeVisible();

  view.unmount();
  planner();
  expect(summers()).toBeChecked();
  expect(finish('Fall 2037')).toBeVisible();
  click('Add year');
  expect(screen.getByRole('button', { name: 'Edit 2038' })).toBeEnabled();
  expect(finish('Fall 2037')).toBeVisible();
});

test('taking a scheduled term off moves its courses past skipped summers and can be undone', async () => {
  planner(syntheticSchedule, { 'CS-6200': 14 });
  change('Starting semester', '203202');
  add('6200');
  fireEvent.click(screen.getByRole('switch', { name: 'Skip summers' }));
  const order = (season) =>
    tileOrder(screen.getByRole('region', { name: `${season} 2032` }));
  expect(order('Spring')).toEqual(['CS 6200']);
  click('Close editor');
  click('Edit Spring 2032');
  const dialog = await screen.findByRole('dialog', { name: 'Spring 2032' });
  fireEvent.click(
    within(dialog).getByRole('button', { name: /Take semester off/ }),
  );
  click('View Fall 2032: 1 planned');
  expect(order('Fall')).toEqual(['CS 6200']);
  expect(screen.getByRole('region', { name: 'Spring 2032' })).toHaveTextContent(
    'Semester off',
  );
  click('Undo');
  expect(order('Spring')).toEqual(['CS 6200']);
  expect(order('Fall')).toEqual([]);
  expect(screen.getByRole('region', { name: 'Summer 2032' })).toHaveTextContent(
    'Semester off',
  );
});

test('compares combinations on the same plan and applies only the final preview', () => {
  const view = planner();
  change('Starting semester', '203202');
  const before = localStorage.getItem(guestKey);
  click('Edit course loads');
  const map = screen.getByRole('region', { name: 'Program timeline' });
  for (const [pattern, finish] of [
    ['12', 'Fall 2034'],
    ['2112', 'Summer 2034'],
    ['1122', 'Summer 2034'],
    ['11', 'Spring 2035 (unchanged)'],
    ['3 1 2 2 1', 'Fall 2033'],
  ]) {
    change('Course pattern', pattern);
    expect(map).toHaveTextContent('Current finish: Spring 2035');
    expect(map).toHaveTextContent(`With this pattern: ${finish}`);
    expect(screen.getByLabelText('Course count for Spring 2032')).toHaveValue(
      '',
    );
    expect(localStorage.getItem(guestKey)).toBe(before);
  }
  change('Course pattern', '3 1 0');
  expect(map).not.toHaveTextContent('With this pattern');
  expect(screen.getByRole('button', { name: 'Apply once' })).toBeDisabled();
  click('Clear pattern');
  expect(screen.getByLabelText('Course pattern')).toHaveFocus();
  expect(screen.getByLabelText('Course pattern')).toHaveValue('');
  change('Course pattern', '2112');
  click('Done editing loads');
  expect(localStorage.getItem(guestKey)).toBe(before);
  click('Edit course loads');
  expect(screen.getByLabelText('Course pattern')).toHaveValue('');
  change('Course pattern', '12');
  change('Course pattern', '3 1 2 2 1');
  click('Apply once');
  expect(map).toHaveTextContent('Estimated finish: Fall 2033');
  expect(map).not.toHaveTextContent('With this pattern');
  change('Course pattern', '31221');
  expect(map).toHaveTextContent('With this pattern: Fall 2033 (unchanged)');
  expect(screen.getByRole('button', { name: 'Apply once' })).toBeDisabled();
  change('Course pattern', '12');
  expect(map).toHaveTextContent('With this pattern: Spring 2034');
  click('Clear pattern');
  click('Undo');
  expect(localStorage.getItem(guestKey)).toBe(before);
  change('Course pattern', '2112');
  click('Apply once');
  view.unmount();
  planner();
  expect(
    screen.getByRole('heading', { name: 'Estimated finish: Summer 2034' }),
  ).toBeVisible();
});

test('does not claim equal finishes beyond the horizon and restores an in-range estimate', () => {
  planner();
  change('Starting semester', '209802');
  click('Edit course loads');
  const map = screen.getByRole('region', { name: 'Program timeline' });
  change('Course pattern', '12');
  expect(map).toHaveTextContent('Current finish: Beyond Fall 2099');
  expect(map).toHaveTextContent('With this pattern: Beyond Fall 2099');
  expect(map).not.toHaveTextContent('unchanged');
  change('Course pattern', '3333');
  expect(map).toHaveTextContent('With this pattern: Spring 2099');
  click('Apply once');
  expect(map).toHaveTextContent('Estimated finish: Spring 2099');
  change('Course pattern', '1111');
  expect(map).toHaveTextContent('With this pattern: Beyond Fall 2099');
  click('Apply once');
  expect(map).toHaveTextContent('Estimated finish: Beyond Fall 2099');
  expect(map).not.toHaveTextContent(/study terms? left|\d+ years?\b/);
});

test('previews one dated pattern before saving and supports individual changes, reset, Undo and reload', () => {
  const view = planner();
  change('Starting semester', '203202');
  const map = screen.getByRole('region', { name: 'Program timeline' });
  const before = localStorage.getItem(guestKey);
  click('Edit course loads');
  for (const invalid of ['2102', '2,,1', '1.2', '211x', '2'.repeat(19)]) {
    change('Course pattern', invalid);
    expect(screen.getByLabelText('Course pattern')).toHaveValue(invalid);
    expect(screen.getByLabelText('Course pattern')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Apply once' })).toBeDisabled();
    expect(localStorage.getItem(guestKey)).toBe(before);
  }
  change('Course pattern', '2112');
  expect(map).toHaveTextContent(
    /Spring 2032: 2 courses.*Summer 2032: 1 course.*Fall 2032: 1 course.*Spring 2033: 2 courses/,
  );
  expect(map).toHaveTextContent('10 study terms left');
  expect(localStorage.getItem(guestKey)).toBe(before);
  click('Apply once');
  expect(map).toHaveTextContent('Estimated finish: Summer 2034');
  expect(map).toHaveTextContent('8 study terms left');
  expect(amounts()).toEqual([]);
  expect(progress()).toEqual(['Completed 0', 'Planned 0', 'Remaining 30']);
  click('Undo');
  expect(map).toHaveTextContent('10 study terms left');
  change('Course pattern', '2, 1, 1, 2');
  click('Apply once');
  change('Course count for Spring 2032', '3');
  expect(map).toHaveTextContent('Estimated finish: Spring 2034');
  change('Course count for Spring 2032', '');
  expect(map).toHaveTextContent('Estimated finish: Fall 2034');
  click('Undo');
  change('Study pace', '2');
  expect(screen.getByLabelText('Course count for Summer 2032')).toHaveValue(
    '1',
  );
  expect(screen.getByLabelText('Course count for Spring 2032')).toHaveValue(
    '3',
  );
  click('Done editing loads');
  click('Edit courses');
  click('Take Summer 2032 off');
  click('Close editor');
  expect(
    within(map).getByRole('button', {
      name: 'View Spring 2032: 3 to place, Goal 3',
    }),
  ).toBeEnabled();
  expect(
    within(map).getByRole('button', { name: 'View Summer 2032: Off, Saved 1' }),
  ).toBeEnabled();
  view.unmount();
  planner();
  expect(
    screen.getByRole('button', { name: 'View Summer 2032: Off, Saved 1' }),
  ).toBeVisible();
  click('View Summer 2032: Off, Saved 1');
  click('Reopen Summer 2032');
  click('Close editor');
  expect(
    screen.getByRole('button', {
      name: 'View Summer 2032: 1 to place, Goal 1',
    }),
  ).toBeVisible();
});

test('course goals preserve actual costs and placements when over capacity and skip closed dates in the preview', () => {
  planner();
  change('Starting semester', '203108');
  add('6200', '203108');
  click('Mark complete: CS 6200');
  add('6210');
  add('CS 6250');
  click('Take Summer 2032 off');
  change('Residency for estimates', 'inState');
  const prices = amounts();
  const credits = progress();
  click('Edit course loads');
  expect(screen.queryByLabelText('Plan year')).toBeNull();
  expect(screen.queryByLabelText('Course count for Fall 2031')).toBeNull();
  expect(screen.queryByLabelText('Course count for Summer 2032')).toBeNull();
  change('Course pattern', '12');
  const map = screen.getByRole('region', { name: 'Program timeline' });
  expect(map).toHaveTextContent(
    /Fall 2031: skipped \(Completed\).*Spring 2032: 1 course \(2 already scheduled\).*Summer 2032: skipped \(Off\).*Fall 2032: 2 courses/,
  );
  expect(map).toHaveTextContent('With this pattern: Summer 2034');
  change('Course pattern', '22');
  expect(map).not.toHaveTextContent('already scheduled');
  expect(map).toHaveTextContent('With this pattern: Summer 2034');
  expect(amounts()).toEqual(prices);
  expect(progress()).toEqual(credits);
  change('Course pattern', '12');
  click('Apply once');
  expect(map).toHaveTextContent('Estimated finish: Summer 2034');
  expect(
    screen.getByLabelText('Course count for Spring 2032'),
  ).toHaveAccessibleDescription(/2 planned.*Over by 1/);
  change('Course count for Spring 2032', '3');
  click('Done editing loads');
  expect(
    screen.getByRole('button', {
      name: 'View Spring 2032: 2 planned, 1 to place, Goal 3',
    }),
  ).toBeVisible();
  expect(amounts()).toEqual(prices);
  expect(progress()).toEqual(credits);
  click('View Spring 2032: 2 planned, 1 to place, Goal 3');
  expect(
    tileOrder(screen.getByRole('region', { name: 'Spring 2032' })),
  ).toEqual(['CS 6210', 'CS 6250']);
});

test('shows projected spots beside placements but not before the start or beyond coverage', () => {
  planner();
  change('Starting semester', '203108');
  change('Study pace', '2');
  add('CS 6200', '203108');
  add('CS 6210', '203108');
  add('CS 6250', '203202');
  click('Edit breaks');
  expect(screen.queryByLabelText('Plan year')).toBeNull();
  click('Take off Summer 2032: 2 to place');
  click('Done editing breaks');
  const map = screen.getByRole('region', { name: 'Program timeline' });
  const cell = (term) =>
    within(map).getByRole('button', { name: `Edit ${term}` });
  expect(map).toHaveTextContent('7 to place');
  expect(cell('Spring 2031')).toHaveTextContent('Before start');
  expect(cell('Summer 2031')).toHaveTextContent('Before start');
  expect(
    within(map).getByRole('button', { name: 'View Fall 2031: 2 planned' }),
  ).toBeEnabled();
  expect(cell('Spring 2032')).toHaveTextContent('1 to place');
  expect(
    within(map).getByRole('button', {
      name: 'View Spring 2032: 1 planned, 1 to place',
    }),
  ).toBeEnabled();
  expect(cell('Summer 2032')).toHaveTextContent('Off');
  for (const term of ['Fall 2032', 'Spring 2033', 'Summer 2033'])
    expect(cell(term)).toHaveTextContent('2 to place');
  expect(cell('Fall 2033')).toHaveTextContent('Open');
  click('Edit breaks');
  click('Reopen Summer 2032: Off');
  click('Done editing breaks');
  expect(cell('Summer 2032')).toHaveTextContent('2 to place');
  expect(cell('Summer 2033')).toHaveTextContent('Open');
});

test('an explicit summer off rejects a group drop and a single add but allows exact placement next year', async () => {
  const view = planner(syntheticSchedule, { 'CS-6200': 14, 'CS-6210': 18 });
  change('Starting semester', '203108');
  change('Study pace', '2');
  change('Residency for estimates', 'inState');
  add('6200', '203108');
  add('6210', '203108');
  add('CS 6250', '203202');
  click('Take Summer 2032 off');
  const summer = screen.getByRole('region', { name: 'Summer 2032' });
  expect(summer).toHaveTextContent('Semester off');
  expect(summer).not.toHaveTextContent(/credits|Term cost|h\/week/);
  expect(cost()).toHaveTextContent('2 of 2 semesters priced');
  compare('6515');
  expect(
    screen.queryByRole('button', { name: 'Add to Summer 2032' }),
  ).toBeNull();
  click('Cancel comparison');
  change('Plan year', '2031');
  selectCourses();
  compare('6200');
  compare('6210');
  click('Next year');
  expect(screen.getByText('2 selected')).toBeVisible();
  const before = localStorage.getItem(guestKey);
  layoutBoard();
  startPointerDrag(
    screen.getByRole('button', { name: 'Drag 2 selected courses' }),
    80,
    600,
  );
  movePointer(80, 260);
  endPointerDrag(80, 260);
  expect(localStorage.getItem(guestKey)).toBe(before);
  click('Place');
  const modal = await screen.findByRole('dialog');
  expect(
    within(modal).getByRole('option', { name: 'Summer 2032 · Off' }),
  ).toBeDisabled();
  change('Destination semester', '203202');
  change('Position', 'CS-6250');
  expect(modal).toHaveTextContent('At least 32 h/week');
  click('Place in Spring 2032');
  expect(
    tileOrder(screen.getByRole('region', { name: 'Spring 2032' })),
  ).toEqual(['CS 6200', 'CS 6210', 'CS 6250']);
  click('Undo');
  expect(localStorage.getItem(guestKey)).toBe(before);
  click('Reopen Summer 2032');
  expect(
    screen.getByRole('button', { name: 'Find courses for Summer 2032' }),
  ).toBeEnabled();
  click('Undo');
  view.unmount();
  planner();
  expect(screen.getByLabelText('Starting semester')).toHaveValue('203108');
  expect(screen.getByLabelText('Study pace')).toHaveValue('2');
  click('Edit courses');
  click('Next year');
  expect(
    screen.getByRole('button', { name: 'Reopen Summer 2032' }),
  ).toBeEnabled();
});

test('single positioning can cancel, place into a blank year and undo without losing selections or completion', async () => {
  planner();
  add('6200', '203108');
  click('Mark complete: CS 6200');
  click('Edit: CS 6200');
  click('Choose exact position');
  await screen.findByRole('dialog');
  click('Cancel');
  expect(
    screen.getByRole('button', { name: 'Choose exact position' }),
  ).toHaveFocus();
  click('Choose exact position');
  await screen.findByRole('dialog');
  change('Destination semester', '203402');
  click('Place in Spring 2034');
  expect(screen.getByLabelText('Plan year')).toHaveValue('2034');
  expect(
    screen.getByRole('button', { name: 'Undo completion: CS 6200' }),
  ).toBeEnabled();
  click('Undo');
  click('View Fall 2031: 1 done');
  expect(
    within(screen.getByRole('region', { name: 'Fall 2031' })).getByRole(
      'button',
      { name: 'Undo completion: CS 6200' },
    ),
  ).toBeEnabled();
});

test('route retry resets without exposing exception data', () => {
  const reset = jest.fn();
  render(
    <MantineProvider>
      <PlannerError error={new Error('CS-6515')} reset={reset} />
    </MantineProvider>,
  );
  expect(screen.queryByText(/CS-6515/)).toBeNull();
  click('Try again');
  expect(reset).toHaveBeenCalledTimes(1);
});
