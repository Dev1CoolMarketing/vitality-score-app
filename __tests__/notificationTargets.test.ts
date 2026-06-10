import { getNotificationTarget, getNotificationTargetFromData } from '@/lib/notificationTargets';

describe('notificationTargets', () => {
  it('returns an internal target for targetRoute metadata', () => {
    expect(
      getNotificationTarget({
        targetRoute: '/t-log?logType=vitality',
      }),
    ).toEqual({
      kind: 'internal',
      href: '/t-log?logType=vitality',
      label: 'Open check-in',
    });
  });

  it('returns an external target for targetUrl metadata', () => {
    expect(
      getNotificationTarget({
        targetUrl: 'https://example.com/learn-more',
      }),
    ).toEqual({
      kind: 'external',
      href: 'https://example.com/learn-more',
      label: 'Open link',
    });
  });

  it('supports a generic targetHref and custom targetLabel', () => {
    expect(
      getNotificationTarget({
        targetHref: '/notifications',
        targetLabel: 'View details',
      }),
    ).toEqual({
      kind: 'internal',
      href: '/notifications',
      label: 'View details',
    });
  });

  it('returns null for unsupported target data', () => {
    expect(
      getNotificationTarget({
        targetUrl: 'ftp://example.com/file',
      }),
    ).toBeNull();
  });

  it('extracts a target from raw push payload data', () => {
    expect(
      getNotificationTargetFromData({
        targetUrl: 'mailto:support@example.com',
      }),
    ).toEqual({
      kind: 'external',
      href: 'mailto:support@example.com',
      label: 'Open link',
    });
  });
});
