/** @jest-environment-options {"customExportConditions":["node","node-addons"]} */

import { HeadlessMantineProvider, MantineProvider } from '@mantine/core';
import {
  fireEvent,
  render as renderUI,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PlanLinkBoundary, SharePlan } from '../PlanSharing';
import { programs } from '../_lib';
import { shareSnapshot } from '../planLink';

const plan = {
  program: 'cs',
  track: 'ai',
  items: [
    { term: '202708', courseId: 'CS-7641', completed: true },
    { term: '202702', courseId: 'CS-6515', completed: false },
  ],
  shortlist: ['CS-6200'],
  target: 20,
};
const hash = '#plan=v1.cs.ai.2.202702~CS-6515.202708~CS-7641';
const second = '#plan=v1.a.tools.1.202805~ISYE-6748';
const writeText = jest.fn();
const originalFetch = window.fetch;

beforeEach(() => {
  window.history.replaceState(null, '', '/planner');
  window.fetch = jest.fn();
  writeText.mockReset().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText },
  });
});

afterEach(() => {
  window.fetch = originalFetch;
  delete navigator.clipboard;
  jest.restoreAllMocks();
});

function render(element) {
  return renderUI(element, { wrapper: HeadlessMantineProvider });
}

function click(name) {
  fireEvent.click(screen.getByRole('button', { name }));
}

async function preview() {
  renderUI(<SharePlan plan={plan} workloads={{ 'CS-6515': 12.5 }} />, {
    wrapper: MantineProvider,
  });
  click('Share plan');
  const dialog = await screen.findByRole('dialog', { name: 'Share plan' });
  await waitFor(() => expect(dialog).toBeVisible());
  return within(dialog);
}

test('shows the exact snapshot and disclosure before copying and never changes the author URL', async () => {
  window.history.replaceState(null, '', '/planner?draft=private#semesters');
  const dialog = await preview();
  expect(dialog.getByText(/Anyone with the link/)).toHaveTextContent(
    /can’t revoke it.*later edits won’t change it/,
  );
  expect(
    dialog.getByText(/Specialization: Artificial Intelligence/),
  ).toBeVisible();
  expect(dialog.getByText('OMSCS')).toBeVisible();
  expect(dialog.getAllByRole('term').map((dt) => dt.textContent)).toEqual([
    'Spring 2027',
    'Fall 2027',
  ]);
  expect(dialog.getByText('CS 6515')).toBeVisible();
  expect(dialog.getByText('Spring 2027').parentElement).toHaveTextContent(
    '12.5 h/week',
  );
  expect(dialog.getByText('Fall 2027').parentElement).toHaveTextContent(
    'Hours unknown',
  );
  expect(dialog.getByText('CS 7641')).toBeVisible();
  expect(dialog.queryByText(/CS 6200/)).not.toBeInTheDocument();
  expect(writeText).not.toHaveBeenCalled();
  click('Copy link');
  expect(await dialog.findByText('Link copied.')).toBeVisible();
  expect(writeText).toHaveBeenCalledWith(`http://localhost/planner${hash}`);
  expect(window.location.href).toBe(
    'http://localhost/planner?draft=private#semesters',
  );
  expect(window.fetch).not.toHaveBeenCalled();
});

test('preview, copy and read-only links preserve deliberate within-term order without private fields', async () => {
  const ordered = {
    ...plan,
    items: [
      { term: '202708', courseId: 'CS-7641', completed: true },
      { term: '202702', courseId: 'CS-6601', completed: false },
      { term: '202702', courseId: 'CS-6515', completed: false },
    ],
  };
  const link = shareSnapshot(ordered);
  expect(link?.hash).toBe(
    '#plan=v1.cs.ai.3.202702~CS-6601.202702~CS-6515.202708~CS-7641',
  );
  expect(link?.hash).not.toMatch(/completed|shortlist|target/);
  const preview = renderUI(<SharePlan plan={ordered} workloads={{}} />, {
    wrapper: MantineProvider,
  });
  click('Share plan');
  const dialog = await screen.findByRole('dialog', { name: 'Share plan' });
  await waitFor(() => expect(dialog).toBeVisible());
  expect(
    within(dialog)
      .getAllByRole('term')
      .map((dt) => dt.textContent),
  ).toEqual(['Spring 2027', 'Fall 2027']);
  const spring = within(dialog).getByText('Spring 2027').parentElement;
  expect(spring).toHaveTextContent(/CS 6601.*CS 6515/);
  expect(spring).not.toHaveTextContent(/CS 6515.*CS 6601/);
  click('Copy link');
  expect(await within(dialog).findByText('Link copied.')).toBeVisible();
  expect(writeText).toHaveBeenCalledWith(
    `http://localhost/planner${link?.hash}`,
  );
  preview.unmount();

  const onCopy = jest.fn();
  window.history.replaceState(null, '', `/planner${link?.hash}`);
  render(
    <PlanLinkBoundary onCopy={onCopy} workloads={{}}>
      Private draft
    </PlanLinkBoundary>,
  );
  const reader = within(document.body);
  const sharedSpring = reader.getByText('Spring 2027').parentElement;
  expect(sharedSpring).toHaveTextContent(/CS 6601.*CS 6515/);
  expect(sharedSpring).not.toHaveTextContent(/CS 6515.*CS 6601/);
  expect(document.body).not.toHaveTextContent(
    /Completed|Shortlist|target|tuition/i,
  );
  expect(screen.queryByText('CS 6200')).toBeNull();
  click('Make a copy on this device');
  expect(onCopy).toHaveBeenCalledWith({
    program: 'cs',
    track: 'ai',
    items: [
      { term: '202702', courseId: 'CS-6601', completed: false },
      { term: '202702', courseId: 'CS-6515', completed: false },
      { term: '202708', courseId: 'CS-7641', completed: false },
    ],
  });
});

test.each(
  Object.values(programs).flatMap(({ id, tracks }) =>
    tracks.map(({ id: track, name }) => [id, track, name]),
  ),
)(
  'shows the exact %s / %s path without editable selectors',
  (program, track, name) => {
    const courseId = { cs: 'CS-6515', a: 'CSE-6040', cy: 'CS-6035' }[program];
    const link = shareSnapshot({
      ...plan,
      program,
      track,
      items: [{ term: '202805', courseId, completed: true }],
    });
    window.history.replaceState(null, '', `/planner${link.hash}`);
    render(
      <PlanLinkBoundary workloads={{ [courseId]: 9.5 }} onCopy={jest.fn()}>
        Editor
      </PlanLinkBoundary>,
    );
    expect(
      screen.getByText({ cs: 'OMSCS', a: 'OMSA', cy: 'OMSCyber' }[program]),
    ).toBeVisible();
    expect(
      screen.getByText(
        `${program === 'cs' ? 'Specialization' : 'Track'}: ${name}`,
      ),
    ).toBeVisible();
    expect(screen.getByText('Summer 2028').parentElement).toHaveTextContent(
      '9.5 h/week',
    );
    expect(screen.getByText(courseId.replace('-', ' '))).toBeVisible();
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(document.body).not.toHaveTextContent(
      /Editor|Completed|Shortlist|target|tuition/i,
    );
    expect(window.fetch).not.toHaveBeenCalled();
  },
);

test('shows which summers are open and copies the rule without private progress', () => {
  const study = {
    start: '202702',
    pace: 1,
    skipSummers: true,
    openSummers: ['203505'],
    breaks: ['202805'],
    targets: { 202705: 2 },
  };
  const link = shareSnapshot({ ...plan, study });
  window.history.replaceState(null, '', `/planner${link.hash}`);
  const onCopy = jest.fn();
  render(<PlanLinkBoundary onCopy={onCopy}>Editor</PlanLinkBoundary>);
  expect(screen.getByText(/Unlisted summers are off/)).toBeVisible();
  expect(screen.getByText('Summer 2027').parentElement).toHaveTextContent(
    /Semester off.*Saved course goal: 2/,
  );
  expect(screen.getByText('Summer 2028').parentElement).toHaveTextContent(
    'Semester off',
  );
  expect(screen.getByText('Summer 2035').parentElement).toHaveTextContent(
    'Open summer',
  );
  click('Make a copy on this device');
  expect(onCopy).toHaveBeenCalledWith({
    program: 'cs',
    track: 'ai',
    study,
    items: [
      { term: '202702', courseId: 'CS-6515', completed: false },
      { term: '202708', courseId: 'CS-7641', completed: false },
    ],
  });
});

test('keeps distinct cross-listed codes visible without adding overlapping work twice', () => {
  window.history.replaceState(
    null,
    '',
    '/planner#plan=v1.a.tools.2.202805~MGT-6748.202805~ISYE-6748',
  );
  render(
    <PlanLinkBoundary
      workloads={{ 'ISYE-6748': 9, 'MGT-6748': 11 }}
      onCopy={jest.fn()}
    >
      Editor
    </PlanLinkBoundary>,
  );
  const term = screen.getByText('Summer 2028').parentElement;
  expect(term).toHaveTextContent(
    'ISYE 6748 Applied Analytics Practicum · 9 h/week',
  );
  expect(term).toHaveTextContent(
    'MGT 6748 Applied Analytics Practicum · 11 h/week',
  );
  expect(term).toHaveTextContent('Possible overlap');
  expect(term).not.toHaveTextContent('20 h/week');
});

test('cancel closes the preview without making a copy', async () => {
  await preview();
  click('Cancel');
  expect(screen.queryByText('CS 6515')).not.toBeInTheDocument();
  expect(writeText).not.toHaveBeenCalled();
});

test.each(['denied', 'unavailable'])(
  'clipboard %s leaves an accessible, selected link',
  async (reason) => {
    if (reason === 'denied') writeText.mockRejectedValue(new Error('Denied'));
    else delete navigator.clipboard;
    const dialog = await preview();
    click('Copy link');
    const field = await dialog.findByRole('textbox', { name: 'Share link' });
    expect(dialog.getByRole('status')).toHaveTextContent(
      'Copy the selected text',
    );
    expect(field).toHaveFocus();
    expect(field).toHaveAttribute('readonly');
    expect(field.value.slice(field.selectionStart, field.selectionEnd)).toBe(
      `http://localhost/planner${hash}`,
    );
  },
);

test('server output, initial open and reload never enter private state or save the snapshot', () => {
  const Editor = jest.fn(() => <p>Private draft</p>);
  const onCopy = jest.fn();
  const read = jest.spyOn(Storage.prototype, 'getItem');
  const write = jest.spyOn(Storage.prototype, 'setItem');
  const page = (
    <PlanLinkBoundary onCopy={onCopy}>
      <Editor />
    </PlanLinkBoundary>
  );
  window.history.replaceState(null, '', `/planner${hash}`);
  expect(renderToStaticMarkup(page)).not.toMatch(/Private draft|CS 6515/);
  render(page).unmount();
  render(page);
  expect(screen.getByRole('heading', { name: /Read only/i })).toHaveFocus();
  expect(screen.getByText('CS 6515')).toBeVisible();
  expect(screen.getByText(/don’t need to sign in/)).toBeVisible();
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  expect(Editor).not.toHaveBeenCalled();
  expect(onCopy).not.toHaveBeenCalled();
  expect(window.fetch).not.toHaveBeenCalled();
  expect(read).not.toHaveBeenCalled();
  expect(write).not.toHaveBeenCalled();
  click('Open my planner');
  expect(window.location.hash).toBe('');
  expect(screen.getByText('Private draft')).toBeVisible();
  expect(onCopy).not.toHaveBeenCalled();
});

test('back and forward isolate links and copy only the current one into a new local draft', async () => {
  const onCopy = jest.fn();
  window.history.replaceState(null, '', `/planner${hash}`);
  render(<PlanLinkBoundary onCopy={onCopy}>Private draft</PlanLinkBoundary>);
  window.location.hash = second;
  expect(await screen.findByText('Summer 2028')).toBeVisible();
  expect(screen.queryByText('CS 6515')).not.toBeInTheDocument();
  window.history.back();
  expect(await screen.findByText('CS 6515')).toBeVisible();
  expect(screen.queryByText('Summer 2028')).not.toBeInTheDocument();
  window.history.forward();
  expect(await screen.findByText('ISYE 6748')).toBeVisible();
  expect(screen.getByText('Track: Analytical Tools')).toBeVisible();
  expect(onCopy).not.toHaveBeenCalled();
  click('Make a copy on this device');
  expect(onCopy).toHaveBeenCalledTimes(1);
  expect(onCopy).toHaveBeenCalledWith({
    program: 'a',
    track: 'tools',
    items: [{ courseId: 'ISYE-6748', term: '202805', completed: false }],
  });
  expect(window.location.hash).toBe('');
  expect(screen.getByText('Private draft')).toBeVisible();
});

test.each(['#requirements', '#semesters', '#plan-cost'])(
  'preserves %s but keeps broken links out of the editor',
  async (anchor) => {
    window.history.replaceState(null, '', `/planner${anchor}`);
    const onCopy = jest.fn();
    render(<PlanLinkBoundary onCopy={onCopy}>Private draft</PlanLinkBoundary>);
    expect(screen.getByText('Private draft')).toBeVisible();
    expect(window.location.hash).toBe(anchor);
    window.location.hash = hash;
    expect(await screen.findByText('CS 6515')).toBeVisible();
    window.location.hash = '#plan=%E0%A4%A';
    expect(await screen.findByText(/link doesn’t work/)).toHaveFocus();
    expect(document.body).not.toHaveTextContent(/CS 6515|Private draft|%E0/);
    expect(
      screen.queryByRole('button', { name: /Make a copy/ }),
    ).not.toBeInTheDocument();
    expect(onCopy).not.toHaveBeenCalled();
  },
);
