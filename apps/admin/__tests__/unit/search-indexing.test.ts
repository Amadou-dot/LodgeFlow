import { metadata } from '@/app/layout';

jest.mock('@/styles/globals.css', () => ({}));
jest.mock('@/app/providers', () => ({ Providers: () => null }));
jest.mock('@/components/DynamicClerkProvider', () => ({
  DynamicClerkProvider: () => null,
}));
jest.mock('@/config/fonts', () => ({
  fontSans: { variable: 'test-font' },
}));

describe('admin search indexing policy', () => {
  test('excludes the staff application and its public authentication pages', () => {
    expect(metadata.robots).toEqual(
      expect.objectContaining({
        index: false,
        googleBot: expect.objectContaining({ index: false }),
      })
    );
  });

  test('does not identify private admin pages as a public canonical', () => {
    expect(metadata.alternates?.canonical).toBeUndefined();
    expect(metadata.openGraph?.url).toBeUndefined();
  });

  test('allows crawlers to read page noindex while excluding API paths', async () => {
    const rules = import('@/app/robots').then(({ default: robots }) => {
      const policy = robots();
      const groups = Array.isArray(policy.rules)
        ? policy.rules
        : [policy.rules];
      return groups.map(group => ({
        userAgent: [group.userAgent ?? '*'].flat(),
        allow: [group.allow ?? []].flat(),
        disallow: [group.disallow ?? []].flat(),
      }));
    });

    await expect(rules).resolves.toEqual([
      { userAgent: ['*'], allow: ['/'], disallow: ['/api/'] },
    ]);
  });
});
