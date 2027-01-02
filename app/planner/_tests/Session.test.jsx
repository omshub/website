import { MantineProvider } from '@mantine/core';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { useAuth } from '@/context/AuthContext';
import { PrivatePlanProvider } from '@/context/PrivatePlanAccess';
import Planner from '../Planner';
import {
  addCopy,
  currentPlan,
  editPlan,
  guestKey,
  openSession,
  save,
} from '../storage';

jest.mock('@/context/AuthContext', () => ({ useAuth: jest.fn() }));

const originalFetch = window.fetch;
const plan = {
  program: 'cs',
  track: 'systems',
  items: [],
  shortlist: ['CS-6515'],
  target: 20,
};
const record = {
  id: 'one',
  name: 'Night school',
  updatedAt: '2026-12-01T12:00:00Z',
  revision: 4,
  plan,
};
const response = (value, status = 200) => ({
  ok: status === 200,
  status,
  json: async () => value,
});
const page = (enabled = true) => (
  <MantineProvider>
    <PrivatePlanProvider enabled={enabled}>
      <Planner schedule={null} />
    </PrivatePlanProvider>
  </MantineProvider>
);
const change = (label, value) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = (name) => fireEvent.click(screen.getByRole('button', { name }));
const requests = () =>
  window.fetch.mock.calls.map(([, init]) => JSON.parse(init.body));

beforeEach(() => {
  window.history.replaceState(null, '', '/planner');
  localStorage.clear();
  sessionStorage.clear();
  useAuth.mockReturnValue({ user: { id: 'student' } });
  window.fetch = jest.fn();
});

afterEach(() => {
  jest.restoreAllMocks();
  window.fetch = originalFetch;
  localStorage.clear();
  sessionStorage.clear();
});

async function openPrivate(saved = record) {
  window.fetch
    .mockResolvedValueOnce(response([saved]))
    .mockResolvedValueOnce(response(saved));
  click('My plans');
  fireEvent.click(
    await screen.findByRole('button', { name: 'Open Night school' }),
  );
  await screen.findByText('Saved to your account');
}

it.each([
  null,
  { id: 'guest', is_anonymous: true },
  { id: 'student', is_anonymous: false },
])(
  'keeps plans local with profile saving off across #saved, sign-in, tab recovery and shared imports for %j',
  (user) => {
    jest.replaceProperty(process, 'env', {
      ...process.env,
      NEXT_PUBLIC_SUPABASE_URL: 'https://account.invalid',
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'synthetic',
    });
    jest.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('Denied');
    });
    window.history.replaceState(null, '', '/planner#saved');
    useAuth.mockReturnValue({ user });
    const first = render(page(false));
    expect(
      screen.getByText('Profile saving is unavailable, even if you sign in.'),
    ).toBeVisible();
    expect(screen.queryByText(/Sign in to save private plans/)).toBeNull();
    expect(screen.queryByText('My plans')).toBeNull();
    expect(screen.queryByText('Save a private copy')).toBeNull();
    change('Specialization', 'ml');
    expect(screen.getByRole('alert')).toHaveTextContent('only in this tab');
    useAuth.mockReturnValue({ user: { id: 'other' } });
    first.rerender(page(false));
    expect(screen.queryByText('Saved to your account')).toBeNull();
    first.unmount();

    window.history.replaceState(
      null,
      '',
      '/planner#plan=v1.cs.ai.1.202702~CS-6515',
    );
    const reader = render(page(false));
    expect(screen.getByText('CS 6515')).toBeVisible();
    click('Make a copy on this device');
    expect(screen.getByLabelText('Specialization')).toHaveValue('ai');
    expect(screen.getByRole('button', { name: 'Share plan' })).toBeEnabled();
    reader.unmount();
    render(page(false));
    change('Browser plan', '');
    expect(screen.getByLabelText('Specialization')).toHaveValue('ml');
    expect(window.fetch).not.toHaveBeenCalled();
  },
);

it('can edit and share in preview even when both browser stores are denied', async () => {
  jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new DOMException('Denied');
  });
  window.history.replaceState(
    null,
    '',
    '/planner#plan=v1.cs.ai.1.202702~CS-6515',
  );
  render(page(false));
  click('Make a copy on this device');
  change('Specialization', 'ml');
  expect(screen.getByRole('alert')).toHaveTextContent('in memory only');
  expect(screen.getByLabelText('Specialization')).toHaveValue('ml');
  click('Share plan');
  expect(
    await screen.findByRole('button', { name: 'Copy link' }),
  ).toBeEnabled();
  expect(window.fetch).not.toHaveBeenCalled();
});

it('drops the account editor rather than moving private work into preview storage', async () => {
  const view = render(page());
  change('Specialization', 'ml');
  const draft = localStorage.getItem(guestKey);
  await openPrivate();
  window.fetch.mockClear();
  view.rerender(page(false));
  expect(screen.queryByText(/Night school/)).toBeNull();
  expect(screen.getByLabelText('Specialization')).toHaveValue('ml');
  expect(localStorage.getItem(guestKey)).toBe(draft);
  expect(sessionStorage.length).toBe(0);
  change('Specialization', 'hci');
  expect(window.fetch).not.toHaveBeenCalled();
  expect(screen.queryByText('Saved to your account')).toBeNull();
});

it('treats anonymous auth sessions as local even at the private list anchor', () => {
  useAuth.mockReturnValue({ user: { id: 'visitor', is_anonymous: true } });
  window.history.replaceState(null, '', '/planner#saved');
  const view = render(page());
  expect(
    screen.queryByRole('button', { name: 'Save a private copy' }),
  ).toBeNull();
  change('Specialization', 'ml');
  view.unmount();
  render(page());
  expect(screen.getByLabelText('Specialization')).toHaveValue('ml');
  expect(window.fetch).not.toHaveBeenCalled();
});

it('preserves the browser draft and can read a link when private storage is unavailable', async () => {
  window.fetch.mockResolvedValue(response(null, 503));
  const view = render(page());
  change('Specialization', 'ml');
  click('My plans');
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Private plans are unavailable',
  );
  click('Save a private copy');
  change('Plan name', record.name);
  click('Create private plan');
  await waitFor(() =>
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Private plans are unavailable',
    ),
  );
  expect(screen.queryByText('Saved to your account')).toBeNull();
  expect(localStorage.getItem(guestKey)).not.toContain(record.name);
  view.unmount();

  useAuth.mockReturnValue({ user: null });
  window.history.replaceState(
    null,
    '',
    '/planner#plan=v1.cs.ai.1.202702~CS-6515',
  );
  render(page());
  expect(screen.getByText('CS 6515')).toBeVisible();
  click('Open my planner');
  expect(screen.getByLabelText('Specialization')).toHaveValue('ml');
  expect(requests().map(({ action }) => action)).toEqual(['list', 'create']);
});

it('keeps failed private saves out of the guest notebook and retries the original revision', async () => {
  render(page());
  change('Specialization', 'ml');
  const browser = localStorage.getItem(guestKey);
  await openPrivate();
  window.fetch
    .mockResolvedValueOnce(response(null, 503))
    .mockResolvedValueOnce(response(null, 409));
  change('Specialization', 'hci');
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Keep this tab open',
  );
  expect(screen.getByText('Not saved')).toBeVisible();
  expect(screen.queryByText('Saved to your account')).toBeNull();
  click('Retry saving');
  await screen.findByText(/changed elsewhere/);
  expect(requests().slice(2)).toEqual(
    Array(2).fill({
      action: 'update',
      id: record.id,
      revision: record.revision,
      plan: { ...plan, track: 'hci' },
    }),
  );
  expect(screen.getByLabelText('Specialization')).toHaveValue('hci');
  expect(localStorage.getItem(guestKey)).toBe(browser);
  expect(sessionStorage.length).toBe(0);
});

it('keeps browser work local across sign-in until a named private copy is submitted', async () => {
  useAuth.mockReturnValue({ user: null });
  const view = render(page());
  change('Specialization', 'ml');
  const before = localStorage.getItem(guestKey);
  useAuth.mockReturnValue({ user: { id: 'student' } });
  view.rerender(page());
  click('Save a private copy');
  change('Plan name', '  Night school  ');
  expect(window.fetch).not.toHaveBeenCalled();
  const submitted = JSON.parse(before).plans.cs;
  window.fetch.mockResolvedValueOnce(response({ ...record, plan: submitted }));
  click('Create private plan');
  await screen.findByText('Private · Night school');
  expect(requests()).toEqual([
    { action: 'create', name: 'Night school', plan: submitted },
  ]);
  expect(window.fetch.mock.calls[0][1].headers['X-Expected-User']).toBe(
    'student',
  );
  window.fetch.mockResolvedValueOnce(
    response({ ...record, revision: 5, name: 'Evening', plan: submitted }),
  );
  click('Rename');
  change('Plan name', 'Evening');
  click('Save name');
  await screen.findByText('Private · Evening');
  jest
    .spyOn(window, 'confirm')
    .mockReturnValueOnce(false)
    .mockReturnValueOnce(true);
  click('Delete');
  expect(requests()).toHaveLength(2);
  window.fetch.mockResolvedValueOnce(response(null));
  click('Delete');
  await screen.findByText('Saved in this browser');
  expect(requests().slice(1)).toEqual([
    { action: 'rename', id: 'one', revision: 4, name: 'Evening' },
    { action: 'delete', id: 'one', revision: 5 },
  ]);
  expect(localStorage.getItem(guestKey)).toBe(before);
  expect(sessionStorage.length).toBe(0);
});

it('shows course goals read-only, copies them independently and blocks incompatible private saves', async () => {
  const initial = openSession();
  save(initial, editPlan(initial.book, plan));
  const before = localStorage.getItem(guestKey);
  const hash =
    '#plan=v3.203202.1.1.203205.3.203202~2,203205~1,203208~3.cs.ai.1.203202~CS-6200';
  window.history.replaceState(null, '', `/planner${hash}`);
  const reader = render(page());
  expect(screen.getByText('Course goal: 2')).toBeVisible();
  expect(screen.getByText('Saved course goal: 1')).toBeVisible();
  expect(screen.getByText('Course goal: 3')).toBeVisible();
  expect(screen.getByText('No courses placed')).toBeVisible();
  expect(screen.queryByText('Edit course loads')).toBeNull();
  expect(localStorage.getItem(guestKey)).toBe(before);
  click('Make a copy on this device');
  expect(
    screen.getByRole('button', { name: 'Save a private copy' }),
  ).toBeDisabled();
  click('Edit course loads');
  change('Course count for Spring 2032', '3');
  reader.unmount();
  const copied = render(page());
  expect(currentPlan(openSession().book).study.targets).toEqual({
    203202: 3,
    203205: 1,
    203208: 3,
  });
  expect(openSession().book.plans.cs).toEqual(plan);
  expect(window.fetch).not.toHaveBeenCalled();
  await openPrivate();
  expect(screen.queryByText('Edit course loads')).toBeNull();
  copied.unmount();
  window.history.replaceState(null, '', `/planner${hash}`);
  render(page(false));
  expect(screen.getByText('Course goal: 2')).toBeVisible();
});

it('preserves a scheduled browser copy on reload and refuses a lossy private copy', async () => {
  const initial = openSession();
  save(initial, editPlan(initial.book, plan));
  window.history.replaceState(
    null,
    '',
    '/planner#plan=v2.203108.2.1.203205.cs.ai.1.203108~CS-6200',
  );
  const reader = render(page());
  expect(screen.getByText('Semester off')).toBeVisible();
  expect(screen.queryByLabelText('Study pace')).toBeNull();
  click('Make a copy on this device');
  expect(screen.getByLabelText('Study pace')).toHaveValue('2');
  expect(
    screen.getByRole('button', { name: 'Save a private copy' }),
  ).toBeDisabled();
  expect(screen.getByText(/Private copies don’t support/)).toBeVisible();
  change('Study pace', '1');
  reader.unmount();
  render(page());
  expect(screen.getByLabelText('Study pace')).toHaveValue('1');
  expect(openSession().book.plans.cs).toEqual(plan);
  expect(currentPlan(openSession().book).study.breaks).toEqual(['203205']);
  expect(window.fetch).not.toHaveBeenCalled();
  await openPrivate();
  expect(screen.queryByLabelText('Study pace')).toBeNull();
  expect(
    screen.getByRole('button', { name: 'Save a private copy' }),
  ).toBeEnabled();
});

function pickGroup() {
  fireEvent.click(
    within(screen.getByRole('region', { name: 'Explore courses' })).getByRole(
      'button',
      { name: 'Select courses' },
    ),
  );
  for (const code of ['CS 6515', 'CS 6250']) {
    change('Search courses', code);
    fireEvent.keyDown(screen.getByLabelText('Search courses'), {
      key: 'Enter',
    });
  }
  expect(screen.getByText('2 selected')).toBeVisible();
}

it('keeps picks through a matching save and places them against the acknowledged revision', async () => {
  render(page());
  await openPrivate();
  const pending = Promise.withResolvers();
  window.fetch.mockReturnValueOnce(pending.promise);
  click('Increase weekly target');
  expect(screen.getByText('Saving…')).toBeVisible();
  pickGroup();
  change('Plan year', '2032');
  const submitted = requests().at(-1).plan;
  expect(submitted.target).toBe(25);
  await act(async () =>
    pending.resolve(
      response({
        ...record,
        revision: 5,
        plan: { target: 25, ...submitted },
      }),
    ),
  );
  await screen.findByText('Saved to your account');
  expect(screen.getByText('2 selected')).toBeVisible();
  click('Place');
  await screen.findByRole('dialog', { name: 'Place selected courses' });
  const placed = {
    ...submitted,
    shortlist: [],
    items: ['CS-6515', 'CS-6250'].map((courseId) => ({
      courseId,
      term: '203202',
      completed: false,
    })),
  };
  window.fetch.mockResolvedValueOnce(
    response({ ...record, revision: 6, plan: placed }),
  );
  click('Place in Spring 2032');
  await screen.findByText('Saved to your account');
  expect(requests().at(-1)).toEqual({
    action: 'update',
    id: record.id,
    revision: 5,
    plan: placed,
  });
  expect(localStorage.length + sessionStorage.length).toBe(0);
});

it('keeps a drag in progress when saving the same ordered courses finishes', async () => {
  render(page());
  const loaded = {
    ...record,
    plan: {
      ...plan,
      items: [
        { courseId: 'CS-6601', term: '203202', completed: true },
        { courseId: 'CS-6210', term: '203202', completed: false },
      ],
    },
  };
  await openPrivate(loaded);
  const pending = Promise.withResolvers();
  window.fetch.mockReturnValueOnce(pending.promise);
  click('Increase weekly target');
  pickGroup();
  const lane = screen.getByRole('region', { name: 'Summer 2032' });
  jest.spyOn(lane, 'getBoundingClientRect').mockReturnValue({
    top: 100,
    bottom: 300,
    left: 0,
    right: 500,
    width: 500,
    height: 200,
  });
  const pointer = {
    pointerId: 1,
    pointerType: 'mouse',
    clientX: 150,
    clientY: 200,
  };
  fireEvent.pointerDown(
    screen.getByRole('button', { name: 'Drag 2 selected courses' }),
    { ...pointer, clientY: 500, button: 0 },
  );
  fireEvent.pointerMove(window, pointer);
  expect(lane).toHaveTextContent('Drop 2 here');
  const submitted = requests().at(-1).plan;
  await act(async () =>
    pending.resolve(response({ ...record, revision: 5, plan: submitted })),
  );
  expect(lane).toHaveTextContent('Drop 2 here');
  fireEvent.pointerCancel(window, pointer);
  expect(lane).toHaveTextContent('No courses yet');
  expect(requests()).toHaveLength(3);
});

it('discards picks when the acknowledged plan actually changes', async () => {
  render(page());
  await openPrivate();
  const pending = Promise.withResolvers();
  window.fetch.mockReturnValueOnce(pending.promise);
  click('Increase weekly target');
  pickGroup();
  await act(async () =>
    pending.resolve(
      response({
        ...record,
        revision: 5,
        plan: { ...plan, target: 25, shortlist: ['CS-6250'] },
      }),
    ),
  );
  await screen.findByText('Saved to your account');
  expect(screen.queryByRole('button', { name: 'Place' })).toBeNull();
  expect(
    screen.getByRole('button', { name: 'Shortlist CS 6250' }),
  ).toHaveAttribute('aria-pressed', 'true');
});

it('does not carry picks into an identical plan with a different identity', async () => {
  const view = render(page());
  await openPrivate();
  pickGroup();
  const other = { ...record, id: 'two', name: 'Backup' };
  window.fetch
    .mockResolvedValueOnce(response([other]))
    .mockResolvedValueOnce(response(other));
  click('My plans');
  fireEvent.click(await screen.findByRole('button', { name: 'Open Backup' }));
  await screen.findByText('Private · Backup');
  expect(screen.queryByRole('button', { name: 'Place' })).toBeNull();
  pickGroup();
  useAuth.mockReturnValue({ user: { id: 'another' } });
  view.rerender(page());
  expect(screen.queryByRole('button', { name: 'Place' })).toBeNull();
});

it('serializes in-flight edits against the acknowledged revision without reverting newer edits', async () => {
  render(page());
  await openPrivate();
  const first = Promise.withResolvers();
  window.fetch
    .mockReturnValueOnce(first.promise)
    .mockResolvedValueOnce(
      response({ ...record, revision: 6, plan: { ...plan, track: 'hci' } }),
    );
  change('Specialization', 'ml');
  change('Specialization', 'hci');
  expect(screen.getByText('Saving…')).toBeVisible();
  expect(requests().filter(({ action }) => action === 'update')).toHaveLength(
    1,
  );
  await act(async () =>
    first.resolve(
      response({ ...record, revision: 5, plan: { ...plan, track: 'ml' } }),
    ),
  );
  await screen.findByText('Saved to your account');
  expect(screen.getByLabelText('Specialization')).toHaveValue('hci');
  expect(requests().slice(2)).toEqual([
    {
      action: 'update',
      id: 'one',
      revision: 4,
      plan: { ...plan, track: 'ml' },
    },
    {
      action: 'update',
      id: 'one',
      revision: 5,
      plan: { ...plan, track: 'hci' },
    },
  ]);
  expect(localStorage.length + sessionStorage.length).toBe(0);
});

it('retains offline changes, handles stale writes and requires consent to discard', async () => {
  render(page());
  await openPrivate();
  window.fetch
    .mockRejectedValueOnce(new TypeError('offline'))
    .mockResolvedValueOnce(response(null, 409));
  change('Specialization', 'ml');
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Keep this tab open',
  );
  change('Specialization', 'hci');
  fireEvent(window, new Event('online'));
  await screen.findByText(/changed elsewhere/);
  expect(requests().at(-1)).toEqual({
    action: 'update',
    id: 'one',
    revision: 4,
    plan: { ...plan, track: 'hci' },
  });
  expect(screen.getByLabelText('Specialization')).toHaveValue('hci');
  jest
    .spyOn(window, 'confirm')
    .mockReturnValueOnce(false)
    .mockReturnValueOnce(true);
  click('Load latest version');
  expect(requests().at(-1).action).toBe('update');
  window.fetch.mockResolvedValueOnce(response({ ...record, revision: 6 }));
  click('Load latest version');
  await screen.findByText('Saved to your account');
  expect(screen.getByLabelText('Specialization')).toHaveValue('systems');
});

it('forgets private work at identity changes, including late replies', async () => {
  const view = render(page());
  await openPrivate();
  const pending = Promise.withResolvers();
  window.fetch.mockReturnValueOnce(pending.promise);
  change('Specialization', 'ml');
  useAuth.mockReturnValue({ user: null });
  view.rerender(page());
  expect(screen.queryByText(/Night school/)).toBeNull();
  useAuth.mockReturnValue({ user: { id: 'other' } });
  view.rerender(page());
  await act(async () => pending.resolve(response(record)));
  expect(screen.queryByText(/Night school/)).toBeNull();
  expect(screen.getByLabelText('Specialization')).not.toHaveValue('ml');
  expect(localStorage.length + sessionStorage.length).toBe(0);
  expect(
    window.fetch.mock.calls.every(
      ([, init]) => init.headers['X-Expected-User'] === 'student',
    ),
  ).toBe(true);
});

it('opens the account list via a saved link and clears private data on rejected identity', async () => {
  window.history.replaceState(null, '', '/planner#saved');
  window.fetch
    .mockResolvedValueOnce(response([record]))
    .mockResolvedValueOnce(response(null, 403));
  render(page());
  fireEvent.click(
    await screen.findByRole('button', { name: 'Open Night school' }),
  );
  expect(await screen.findByRole('alert')).toHaveTextContent('session changed');
  expect(screen.queryByText(/Night school/)).toBeNull();
  expect(
    screen.queryByRole('button', { name: 'Save a private copy' }),
  ).toBeNull();
});

it('keeps a tab fallback after reload, never replaces a newer local copy on retry', () => {
  const local = window.localStorage;
  const denied = jest
    .spyOn(window, 'localStorage', 'get')
    .mockImplementation(() => {
      throw new DOMException('Denied');
    });
  const initial = render(page());
  change('Specialization', 'ml');
  expect(screen.getByRole('alert')).toHaveTextContent('only in this tab');
  initial.unmount();
  render(page());
  expect(screen.getByLabelText('Specialization')).toHaveValue('ml');
  denied.mockRestore();
  local.setItem(guestKey, 'newer');
  click('Retry saving');
  expect(screen.getByRole('alert')).toHaveTextContent('another tab');
  expect(local.getItem(guestKey)).toBe('newer');
  expect(screen.getByLabelText('Specialization')).toHaveValue('ml');
});

it.each(['#plan=v1.cs.ai.1.202702~CS-6515', '#plan=bad'])(
  'gates the real editor before any notebook read or account access for %s',
  (hash) => {
    window.history.replaceState(null, '', `/planner${hash}`);
    const get = jest.spyOn(Storage.prototype, 'getItem');
    const set = jest.spyOn(Storage.prototype, 'setItem');
    render(page());
    expect(screen.queryByLabelText('Specialization')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Find a course' })).toBeNull();
    expect(get.mock.calls.some(([key]) => key === guestKey)).toBe(false);
    expect(set.mock.calls.some(([key]) => key === guestKey)).toBe(false);
    expect(window.fetch).not.toHaveBeenCalled();
  },
);

it('restores shortlist and weekly target after a guest reload', () => {
  useAuth.mockReturnValue(null);
  const view = render(page());
  change('Search courses', 'cs 6515');
  click('Shortlist CS 6515');
  change('Weekly target', '36');
  fireEvent.blur(screen.getByLabelText('Weekly target'));
  view.unmount();
  render(page());
  expect(screen.getByLabelText('Weekly target')).toHaveValue(36);
  click('Shortlist (1)');
  expect(
    screen.getByRole('button', { name: 'Shortlist CS 6515' }),
  ).toHaveAttribute('aria-pressed', 'true');
  expect(window.fetch).not.toHaveBeenCalled();
});

it('imports a link only on request and leaves the existing guest draft intact', () => {
  const initial = openSession();
  save(initial, editPlan(initial.book, plan));
  window.history.replaceState(
    null,
    '',
    '/planner#plan=v1.cs.ai.1.202702~CS-6515',
  );
  const reader = render(page());
  click('Make a copy on this device');
  expect(window.location.hash).toBe('');
  expect(screen.getByLabelText('Specialization')).toHaveValue('ai');
  reader.unmount();
  render(page());
  expect(currentPlan(openSession().book)).toEqual({
    program: 'cs',
    track: 'ai',
    items: [{ term: '202702', courseId: 'CS-6515', completed: false }],
  });
  change('Browser plan', '');
  expect(currentPlan(openSession().book)).toEqual(plan);
  expect(window.fetch).not.toHaveBeenCalled();
});

it('keeps private edits in memory when a shared link opens and a copy is made', async () => {
  render(page());
  await openPrivate();
  window.fetch.mockRejectedValueOnce(new TypeError('offline'));
  change('Specialization', 'ml');
  await screen.findByRole('alert');
  window.location.hash = '#plan=v1.cs.ai.1.202702~CS-6515';
  await screen.findByText('CS 6515');
  expect(screen.queryByText(/Night school/)).toBeNull();
  click('Make a copy on this device');
  expect(screen.getByLabelText('Specialization')).toHaveValue('ml');
  expect(currentPlan(openSession().book).track).toBe('ai');
  expect(localStorage.getItem(guestKey)).not.toMatch(/Night school|\"ml\"/);
  expect(screen.getByRole('alert')).toHaveTextContent('Keep this tab open');
});

it('restores a browser copy independently of the previous local draft', async () => {
  const initial = openSession();
  const guest = save(initial, editPlan(initial.book, plan));
  save(guest, addCopy(guest.book, { ...plan, track: 'hci' }));
  const reopened = openSession();
  expect(currentPlan(reopened.book).track).toBe('hci');
  expect(reopened.book.plans.cs).toEqual(plan);
  const view = render(page());
  change('Browser plan', '');
  expect(screen.getByLabelText('Specialization')).toHaveValue('systems');
  view.unmount();
  render(page());
  await waitFor(() =>
    expect(screen.getByLabelText('Specialization')).toHaveValue('systems'),
  );
  expect(window.fetch).not.toHaveBeenCalled();
});
