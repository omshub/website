import { metadata } from './page';

describe('schedule page metadata', () => {
  it('declares its own www canonical URL', () => {
    expect(metadata.alternates?.canonical).toBe(
      'https://www.omshub.org/schedule',
    );
  });
});
