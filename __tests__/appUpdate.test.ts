import {
  compareAppVersions,
  isStoreVersionNewer,
  parseAndroidPlayVersion,
  parseIosLookupResult,
} from '@/lib/appUpdate';

describe('appUpdate helpers', () => {
  it('compares numeric app versions correctly', () => {
    expect(compareAppVersions('1.0.2', '1.0.3')).toBeLessThan(0);
    expect(compareAppVersions('1.2.0', '1.2')).toBe(0);
    expect(compareAppVersions('1.10.0', '1.2.9')).toBeGreaterThan(0);
  });

  it('detects when the store version is newer', () => {
    expect(isStoreVersionNewer('1.0.2', '1.0.3')).toBe(true);
    expect(isStoreVersionNewer('1.0.2', '1.0.2')).toBe(false);
    expect(isStoreVersionNewer('1.1.0', '1.0.9')).toBe(false);
  });

  it('extracts the latest iOS lookup metadata', () => {
    expect(
      parseIosLookupResult({
        resultCount: 1,
        results: [
          {
            version: '1.0.3',
            trackViewUrl: 'https://apps.apple.com/us/app/t-shots/id6758681987',
          },
        ],
      }),
    ).toEqual({
      latestVersion: '1.0.3',
      storeUrl: 'https://apps.apple.com/us/app/t-shots/id6758681987',
    });
  });

  it('returns empty metadata for malformed lookup payloads', () => {
    expect(parseIosLookupResult(null)).toEqual({ latestVersion: null, storeUrl: null });
    expect(parseIosLookupResult({ results: [{}] })).toEqual({ latestVersion: null, storeUrl: null });
  });

  it('extracts the latest version from Play Store page markup', () => {
    expect(
      parseAndroidPlayVersion('AF_initDataCallback({key: "ds:5", data:[[["1.0.3"]],["stuff"]]});'),
    ).toBe('1.0.3');
    expect(parseAndroidPlayVersion('{"softwareVersion": "2.4.1"}')).toBe('2.4.1');
  });

  it('returns null when the Play Store markup has no version', () => {
    expect(parseAndroidPlayVersion('')).toBeNull();
    expect(parseAndroidPlayVersion('<html><body>Not found</body></html>')).toBeNull();
    expect(parseAndroidPlayVersion(null)).toBeNull();
  });
});
