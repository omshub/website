/** @jest-environment-options {"customExportConditions":["node","node-addons"]} */

import { afterEach, beforeEach, expect, it } from '@jest/globals';
import fs from 'node:fs';
import postcss from 'postcss';
import { screen, within } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadStudentGuides } from '@/lib/studentResources';
import DocumentsPage, { metadata } from './page';

jest.mock('@/lib/studentResources', () => ({ loadStudentGuides: jest.fn() }));

const guides = [
  {
    slug: 'compare-options',
    title: 'Compare options',
    topic: 'Planning',
    summary: 'Prepare a shortlist.',
    programs: ['cs', 'a'],
    term: '202802',
    verifiedOn: '2027-11-30',
    sources: ['Example Office: Handbook', 'Sample Records'],
    sections: [
      {
        heading: 'Start here',
        paragraphs: ['Find a notebook.', 'List alternatives.'],
      },
      { heading: 'Next steps', paragraphs: ['Check for conflicts.'] },
    ],
    related: ['/course', '/schedule', '/recents'],
  },
  {
    slug: 'index',
    title: 'Create an index',
    topic: 'Notes',
    summary: 'Keep notes together.',
    programs: ['cy'],
    term: null,
    verifiedOn: '2027-12-03',
    sources: ['Example Office: Notebook'],
    sections: [
      { heading: 'File notes', paragraphs: ['Sort by section.'] },
      { heading: 'Archive notes', paragraphs: ['Save a copy.'] },
    ],
    related: ['/costs'],
  },
];

async function open(params = {}) {
  const page = await DocumentsPage({ searchParams: Promise.resolve(params) });
  document.body.innerHTML = renderToStaticMarkup(page);
  // Resolve the initial fragment against the server markup, not the empty body.
  if (location.hash) location.replace(location.href);
}

// Select the mobile or print rules independently of jsdom's fixed viewport.
function applyStyles(media) {
  const css = postcss.parse(
    fs.readFileSync('app/documents/documents.module.css', 'utf8'),
  );
  css.walkAtRules('media', (rule) => {
    if (rule.params === media) rule.replaceWith(...rule.nodes);
    else rule.remove();
  });
  const sheet = document.createElement('style');
  sheet.textContent = css.toString();
  document.body.append(sheet);
}

beforeEach(() => {
  loadStudentGuides.mockResolvedValue({ schemaVersion: 1, guides });
});

afterEach(() => {
  document.body.replaceChildren();
  window.history.replaceState(null, '', '/documents');
  jest.resetAllMocks();
});

it('includes every guide in plain server HTML with keyboard-reachable index and return links', async () => {
  await open();
  expect(metadata.alternates.canonical).toBe(
    'https://www.omshub.org/documents',
  );
  const index = screen.getByRole('navigation', { name: 'Guide index' });
  for (const guide of guides) {
    const link = within(index).getByRole('link', { name: guide.title });
    const article = screen.getByRole('article', { name: guide.title });
    expect(link.hash).toBe(`#guide-${guide.slug}`);
    expect(document.querySelector(link.hash)).toBe(article);
    expect(link.tabIndex).toBe(0);
    article.focus();
    expect(article).toHaveFocus();
    expect(article).toHaveTextContent(guide.summary);
    for (const { heading, paragraphs } of guide.sections) {
      expect(
        within(article).getByRole('heading', { name: heading }),
      ).toBeVisible();
      for (const paragraph of paragraphs)
        expect(within(article).getByText(paragraph)).toBeVisible();
    }
    for (const source of guide.sources)
      expect(article).toHaveTextContent(source);
    expect(article.querySelector('time')).toHaveAttribute(
      'datetime',
      guide.verifiedOn,
    );
    expect(article).toHaveTextContent('By OMSHub');
    expect(link).toHaveAccessibleDescription(
      expect.stringContaining(guide.summary),
    );
    expect(
      within(article).getByRole('link', { name: 'Top of guide' }).hash,
    ).toBe(link.hash);
    const back = within(article).getByRole('link', { name: 'Back to index' });
    expect(document.querySelector(back.hash)).toBe(index);
    index.focus();
    expect(index).toHaveFocus();
  }
  expect(screen.getByText(/OMSCS, OMSA · Spring 2028/)).toBeVisible();
  expect(screen.getByText('OMSCyber')).toBeVisible();
  expect(within(index).getByRole('heading', { name: 'Notes' })).toBeVisible();
  expect(screen.getByText('November 30, 2027')).toBeVisible();
  expect(screen.getByRole('link', { name: 'Degree planner' })).toHaveAttribute(
    'href',
    '/planner',
  );
  expect(
    screen.getByRole('link', { name: 'Tuition and costs' }),
  ).toHaveAttribute('href', '/costs');
  const links = screen.getAllByRole('link');
  expect(links.every((link) => link.tabIndex === 0 && !link.target)).toBe(true);
  expect(
    links
      .filter((link) => !link.hash)
      .map((link) => link.pathname)
      .sort(),
  ).toEqual([
    '/costs',
    '/costs',
    '/course',
    '/planner',
    '/recents',
    '/schedule',
  ]);
  expect(links.every((link) => link.origin === location.origin)).toBe(true);
  expect(document.querySelector('iframe, embed, object, script')).toBeNull();
});

it.each([
  ['', 'Compare options'],
  ['#guide-index', 'Create an index'],
  ['#section-1-index', 'Create an index'],
  ['#chapters-index', 'Create an index'],
  ['#missing', 'Compare options'],
  ['#documents-index', 'Compare options'],
])(
  'opens one guide on a cold visit to /documents%s without scripts',
  async (hash, title) => {
    window.history.replaceState(null, '', `/documents${hash}`);
    await open();
    applyStyles();
    const article = screen.getByRole('article');
    expect(article).toHaveAccessibleName(title);
    expect(article).toBeVisible();
    const jumps = within(article).getByRole('navigation', {
      name: 'In this guide',
    });
    for (const link of within(jumps).getAllByRole('link')) {
      const heading = within(article).getByRole('heading', {
        name: link.textContent,
      });
      expect(document.querySelector(link.hash)).toBe(heading);
      heading.focus();
      expect(heading).toHaveFocus();
    }
  },
);

it.each([
  ['', {}, ['Compare options', 'Create an index']],
  ['#guide-index', {}, ['Create an index']],
  ['#section-1-index', {}, ['Create an index']],
  ['', { topic: 'Planning' }, ['Compare options']],
])(
  'prints only the selected guide or the filtered collection at %s %j',
  async (hash, params, titles) => {
    window.history.replaceState(null, '', `/documents${hash}`);
    await open(params);
    applyStyles('print');
    expect(
      screen
        .getAllByRole('article')
        .map(
          (article) =>
            within(article).getByRole('heading', { level: 2 }).textContent,
        ),
    ).toEqual(titles);
    expect(
      screen.getAllByRole('complementary', { name: 'Sources' }),
    ).toHaveLength(titles.length);
    expect(screen.queryByRole('search')).toBeNull();
    expect(screen.queryByRole('navigation')).toBeNull();
  },
);

it.each([
  ['', {}, false],
  ['#documents-index', {}, true],
  ['#guide-index', {}, false],
  ['', { q: 'no match' }, true],
])(
  'keeps mobile search available at %s %j without displacing the article',
  async (hash, params, expanded) => {
    window.history.replaceState(null, '', `/documents${hash}`);
    await open(params);
    applyStyles('(max-width: 52em)');
    if (expanded) {
      expect(screen.getByRole('searchbox')).toBeVisible();
    } else {
      expect(screen.queryByRole('searchbox')).toBeNull();
      expect(
        screen.getByRole('link', { name: 'Browse 2 guides' }),
      ).toBeVisible();
      expect(screen.getByRole('article')).toBeVisible();
    }
  },
);

it('keeps the browse controls keyboard reachable and links each chapter list to its own guide', async () => {
  await open();
  const browse = screen.getByRole('link', { name: 'Browse 2 guides' });
  browse.focus();
  expect(browse).toHaveFocus();
  expect(document.querySelector(browse.hash)).toBe(
    screen.getByRole('navigation', { name: 'Guide index' }),
  );
  for (const article of screen.getAllByRole('article')) {
    const chapterLink = within(article).getByRole('link', {
      name: 'In this guide',
    });
    const nav = within(article).getByRole('navigation', {
      name: 'In this guide',
    });
    expect(document.querySelector(chapterLink.hash)).toBe(nav);
    nav.focus();
    expect(nav).toHaveFocus();
    expect(
      within(article).getByRole('complementary', { name: 'Sources' }),
    ).toBeVisible();
  }
  for (const svg of document.querySelectorAll('svg'))
    expect(svg).toHaveAttribute('aria-hidden', 'true');
});

it('keeps the query in the search box, out of metadata and cross-tool links', async () => {
  const q = 'shortlist';
  await open({ q, topic: 'Planning' });
  expect(screen.getByRole('searchbox')).toHaveValue(q);
  expect(JSON.stringify(metadata)).not.toContain(q);
  expect(metadata.openGraph.url).toBe('https://www.omshub.org/documents');
  for (const link of screen.getAllByRole('link')) {
    const href = link.getAttribute('href');
    expect(href).not.toContain('?');
    if (href.startsWith('/') && href !== '/documents')
      expect(link.rel).toContain('noreferrer');
  }
});

it.each([6, 9])(
  'indexes %i guides without truncating the list or losing deep links',
  async (count) => {
    const entries = Array.from({ length: count }, (_, i) => ({
      ...guides[0],
      slug: `sample-${i}`,
      title: `Sample ${i}`,
    }));
    loadStudentGuides.mockResolvedValueOnce({
      schemaVersion: 1,
      guides: entries,
    });
    await open();
    const index = screen.getByRole('navigation', { name: 'Guide index' });
    expect(index).toHaveTextContent(`${count} guides`);
    for (const { title, slug } of entries) {
      const link = within(index).getByRole('link', { name: title });
      expect(link.hash).toBe(`#guide-${slug}`);
      expect(document.querySelector(link.hash)).toHaveAccessibleName(title);
    }
  },
);

it('submits a local GET with the keyword and topic and supports clearing empty results', async () => {
  await open({ q: 'conflicts', topic: 'Notes' });
  const form = screen.getByRole('search');
  expect(form.method).toBe('get');
  expect(form.getAttribute('action')).toBe('/documents');
  expect(screen.getByRole('searchbox', { name: 'Search guides' })).toHaveValue(
    'conflicts',
  );
  expect(screen.getByRole('combobox', { name: 'Topic' })).toHaveValue('Notes');
  expect(screen.getByRole('button', { name: 'Search' }).type).toBe('submit');
  expect(Object.fromEntries(new FormData(form))).toEqual({
    q: 'conflicts',
    topic: 'Notes',
  });
  expect(screen.getByRole('status')).toHaveTextContent('No guides match');
  expect(screen.getByRole('link', { name: 'Clear filters' })).toHaveAttribute(
    'href',
    '/documents',
  );
});

it.each([
  [{ q: '  cONFLicts   OMSA ' }, 'Compare options'],
  [{ q: 'spring 2028' }, 'Compare options'],
  [{ q: 'Notebook', topic: 'Notes' }, 'Create an index'],
  [{ topic: 'Planning' }, 'Compare options'],
])('filters the index and text together for %j', async (params, title) => {
  await open(params);
  expect(screen.getByRole('article')).toHaveAccessibleName(title);
  expect(
    within(screen.getByRole('navigation', { name: 'Guide index' })).getByRole(
      'link',
      { name: title },
    ),
  ).toHaveTextContent(title);
});

it('ignores repeated or unknown filters and does not treat input as markup or a destination', async () => {
  await open({ q: ['a', 'b'], topic: '//outside.invalid' });
  expect(screen.getAllByRole('article')).toHaveLength(2);
  expect(screen.getByRole('combobox')).toHaveValue('');
  await open({
    q: '"><a href="//outside.invalid">' + 'x'.repeat(200),
    topic: ['Notes', 'Planning'],
  });
  expect(screen.getByRole('searchbox').value).toHaveLength(100);
  expect(
    screen.getAllByRole('link').map((link) => link.getAttribute('href')),
  ).toEqual(['/planner', '/costs', '/documents']);
});

it('offers a local retry without exposing the reader error or pretending there are no matches', async () => {
  loadStudentGuides.mockRejectedValueOnce(new Error('upstream details'));
  await open();
  expect(screen.getByRole('alert')).toHaveTextContent(
    'temporarily unavailable',
  );
  expect(document.body).not.toHaveTextContent('upstream details');
  expect(screen.getByRole('link', { name: 'Try again' })).toHaveAttribute(
    'href',
    '/documents',
  );
  expect(screen.queryByRole('search')).toBeNull();
});
