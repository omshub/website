/** @jest-environment node */

import {
  buildPageMetadata,
  courseUrl,
  DEFAULT_OG_IMAGE,
  pageTitle,
  siteUrl,
} from '../siteMetadata';

describe('site metadata', () => {
  it('builds www URLs without a trailing slash on the home canonical', () => {
    expect(siteUrl()).toBe('https://www.omshub.org');
    expect(siteUrl('/')).toBe('https://www.omshub.org');
    expect(siteUrl('/schedule')).toBe('https://www.omshub.org/schedule');
    expect(courseUrl('CS-7646')).toBe('https://www.omshub.org/course/CS-7646');
  });

  it('applies the title suffix once and keeps canonical, OG, and robots on www', () => {
    const metadata = buildPageMetadata({
      title: 'Course Schedule',
      description: 'Compare course sections.',
      path: '/schedule',
    });
    expect(metadata.title).toBe('Course Schedule');
    expect(pageTitle('Course Schedule')).toBe('Course Schedule | OMSHub');
    expect(metadata.alternates?.canonical).toBe(
      'https://www.omshub.org/schedule',
    );
    expect(metadata.robots).toEqual(
      expect.objectContaining({ index: true, follow: true }),
    );
    expect(metadata.openGraph).toEqual(
      expect.objectContaining({
        url: 'https://www.omshub.org/schedule',
        title: 'Course Schedule | OMSHub',
        images: [DEFAULT_OG_IMAGE],
      }),
    );
    expect(metadata.twitter).toEqual(
      expect.objectContaining({
        title: 'Course Schedule | OMSHub',
        images: [DEFAULT_OG_IMAGE.url],
      }),
    );
  });
});
