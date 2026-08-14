export type IosLookupResult = {
  latestVersion: string | null;
  storeUrl: string | null;
};

function parseNumericVersionParts(version: string): number[] {
  const matches = version.match(/\d+/g);
  if (!matches) {
    return [];
  }

  return matches.map((part) => Number.parseInt(part, 10)).filter((part) => Number.isFinite(part));
}

export function compareAppVersions(left: string, right: string): number {
  const leftParts = parseNumericVersionParts(left);
  const rightParts = parseNumericVersionParts(right);

  if (leftParts.length === 0 || rightParts.length === 0) {
    return left.localeCompare(right, undefined, { sensitivity: 'base', numeric: true });
  }

  const maxLength = Math.max(leftParts.length, rightParts.length);
  for (let index = 0; index < maxLength; index += 1) {
    const leftPart = leftParts[index] ?? 0;
    const rightPart = rightParts[index] ?? 0;

    if (leftPart !== rightPart) {
      return leftPart - rightPart;
    }
  }

  return 0;
}

export function isStoreVersionNewer(currentVersion: string, latestVersion: string): boolean {
  return compareAppVersions(currentVersion, latestVersion) < 0;
}

export function parseAndroidPlayVersion(html: unknown): string | null {
  if (typeof html !== 'string' || html.length === 0) {
    return null;
  }

  // Play Store pages embed the current version in AF_initDataCallback data as [[["x.y.z"]].
  const initDataMatch = html.match(/\[\[\["(\d+(?:\.\d+)*)"\]\]/);
  if (initDataMatch?.[1]) {
    return initDataMatch[1];
  }

  const softwareVersionMatch = html.match(/"softwareVersion"\s*:\s*"([^"]+)"/);
  if (softwareVersionMatch?.[1] && softwareVersionMatch[1].trim().length > 0) {
    return softwareVersionMatch[1].trim();
  }

  return null;
}

export function parseIosLookupResult(payload: unknown): IosLookupResult {
  if (!payload || typeof payload !== 'object') {
    return { latestVersion: null, storeUrl: null };
  }

  const rawResults = (payload as { results?: unknown }).results;
  if (!Array.isArray(rawResults)) {
    return { latestVersion: null, storeUrl: null };
  }

  const firstResult = rawResults.find((result) => result && typeof result === 'object') as
    | { version?: unknown; trackViewUrl?: unknown }
    | undefined;

  return {
    latestVersion:
      typeof firstResult?.version === 'string' && firstResult.version.trim().length > 0
        ? firstResult.version.trim()
        : null,
    storeUrl:
      typeof firstResult?.trackViewUrl === 'string' && firstResult.trackViewUrl.trim().length > 0
        ? firstResult.trackViewUrl.trim()
        : null,
  };
}
