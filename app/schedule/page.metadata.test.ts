import { metadata } from './page';

describe('schedule page metadata', () => {
  it('declares its own www canonical URL and a single title suffix', () => {
    expect(metadata.title).toBe('Course Schedule');
    expect(metadata.alternates?.canonical).toBe(
      'https://www.omshub.org/schedule',
    );
    expect(metadata.openGraph).toEqual(
      expect.objectContaining({
        url: 'https://www.omshub.org/schedule',
        title: 'Course Schedule | OMSHub',
        images: [
          expect.objectContaining({
            url: 'https://www.omshub.org/opengraph-image',
          }),
        ],
      }),
    );
  });
});
