/** @jest-environment-options {"customExportConditions":["node","node-addons"]} */

import { afterEach, beforeEach, expect, it } from '@jest/globals';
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
    sections: [{ heading: 'File notes', paragraphs: ['Sort by section.'] }],
    related: ['/costs'],
  },
];

async function open(params = {}) {
  const page = await DocumentsPage({ searchParams: Promise.resolve(params) });
  document.body.innerHTML = renderToStaticMarkup(page);
}

beforeEach(() => {
  loadStudentGuides.mockResolvedValue({ schemaVersion: 1, guides });
});

afterEach(() => {
  document.body.replaceChildren();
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
    expect(article).toHaveTextContent(guide.verifiedOn);
    const back = within(article).getByRole('link', { name: 'Back to index' });
    expect(document.querySelector(back.hash)).toBe(index);
    index.focus();
    expect(index).toHaveFocus();
  }
  expect(screen.getByText(/OMSCS, OMSA · Spring 2028/)).toBeVisible();
  expect(screen.getByText('Notes · OMSCyber')).toBeVisible();
  const links = screen.getAllByRole('link');
  expect(links.every((link) => link.tabIndex === 0 && !link.target)).toBe(true);
  expect(
    links
      .filter((link) => !link.hash)
      .map((link) => link.pathname)
      .sort(),
  ).toEqual(['/costs', '/costs', '/course', '/recents', '/schedule']);
  expect(links.every((link) => link.origin === location.origin)).toBe(true);
  expect(document.querySelector('iframe, embed, object, script')).toBeNull();
});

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
    within(screen.getByRole('navigation')).getByRole('link'),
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
  ).toEqual(['/costs', '/documents']);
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
