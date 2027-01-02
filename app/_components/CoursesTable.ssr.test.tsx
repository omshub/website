import { renderToStaticMarkup } from 'react-dom/server';
import { MantineProvider } from '@mantine/core';
import { within } from '@testing-library/react';
import CoursesTable from './CoursesTable';
import { coursePrograms, courseSpecializations } from './coursePrograms';

describe('CoursesTable server markup', () => {
  it('renders every course row with an internal anchor and a separate official link', () => {
    const html = renderToStaticMarkup(
      <MantineProvider>
        <CoursesTable
          coursePrograms={coursePrograms}
          specializations={courseSpecializations}
          rows={[
            {
              courseId: 'CS-7646',
              name: 'Machine Learning for Trading',
              url: 'https://omscs.gatech.edu/cs-7646-machine-learning-trading',
              avgDifficulty: 2.8,
              avgWorkload: 10,
              avgOverall: 4.7,
              numReviews: 12,
            },
            {
              courseId: 'CS-6250',
              name: 'Computer Networks',
              url: null,
              avgDifficulty: null,
              avgWorkload: null,
              avgOverall: null,
              numReviews: 0,
            },
          ]}
        />
      </MantineProvider>,
    );
    const container = document.createElement('div');
    container.innerHTML = html;
    expect(within(container).getByLabelText('Program')).toHaveValue(
      'All programs',
    );
    expect(within(container).getByLabelText('Specialization')).toBeEnabled();
    expect(container.querySelector('[role="status"]')).toHaveTextContent(
      '2 courses across all OMS programs',
    );
    const rows = Array.from(container.querySelectorAll('tbody tr'));
    expect(rows).toHaveLength(2);

    const rated = rows.find((row) => row.textContent?.includes('CS-7646'));
    expect(rated?.querySelector('a[href="/course/CS-7646"]')).not.toBeNull();
    expect(
      rated?.querySelector(
        'a[href="https://omscs.gatech.edu/cs-7646-machine-learning-trading"]',
      ),
    ).toHaveAttribute('target', '_blank');
    expect(rated?.textContent).toContain('4.7');

    const unrated = rows.find((row) => row.textContent?.includes('CS-6250'));
    expect(unrated?.querySelector('a[href="/course/CS-6250"]')).not.toBeNull();
    expect(unrated?.textContent).toContain('0');
  });
});
