import type { NotificationMetadata } from '@/lib/api/notifications';

export type NotificationTarget =
  | {
      kind: 'internal';
      href: string;
      label: string;
    }
  | {
      kind: 'external';
      href: string;
      label: string;
    };

const EXTERNAL_TARGET_PATTERN = /^(https?:\/\/|mailto:|tel:)/i;

function readTrimmedString(value: unknown) {
  if (typeof value !== 'string') {
    return null;
  }

  const normalized = value.trim();
  return normalized ? normalized : null;
}

function buildDefaultLabel(target: NotificationTarget) {
  if (target.kind === 'external') {
    return 'Open link';
  }

  if (target.href.startsWith('/t-log')) {
    return 'Open check-in';
  }

  if (target.href.startsWith('/notifications')) {
    return 'Open notifications';
  }

  return 'Open';
}

function fromHref(href: string | null, customLabel: string | null) {
  if (!href) {
    return null;
  }

  let target: NotificationTarget | null = null;

  if (href.startsWith('/')) {
    target = {
      kind: 'internal',
      href,
      label: '',
    };
  } else if (EXTERNAL_TARGET_PATTERN.test(href)) {
    target = {
      kind: 'external',
      href,
      label: '',
    };
  }

  if (!target) {
    return null;
  }

  target.label = customLabel ?? buildDefaultLabel(target);
  return target;
}

export function getNotificationTarget(metadata?: NotificationMetadata | null) {
  if (!metadata) {
    return null;
  }

  const customLabel = readTrimmedString(metadata.targetLabel);
  const routeTarget = fromHref(readTrimmedString(metadata.targetRoute), customLabel);
  if (routeTarget) {
    return routeTarget;
  }

  const hrefTarget = fromHref(readTrimmedString(metadata.targetHref), customLabel);
  if (hrefTarget) {
    return hrefTarget;
  }

  return fromHref(readTrimmedString(metadata.targetUrl), customLabel);
}

export function getNotificationTargetFromData(data: unknown) {
  if (!data || typeof data !== 'object') {
    return null;
  }

  return getNotificationTarget(data as NotificationMetadata);
}
