export function resolveReturnTo(
  value: string | string[] | undefined,
  fallback: string = '/(tabs)',
): string {
  const candidate = Array.isArray(value) ? value[0] : value;
  if (typeof candidate !== 'string') {
    return fallback;
  }

  let current = candidate.trim();
  for (let attempt = 0; attempt < 3; attempt += 1) {
    if (current.startsWith('/')) {
      return current;
    }

    try {
      const decoded = decodeURIComponent(current);
      if (decoded === current) {
        break;
      }
      current = decoded;
    } catch {
      break;
    }
  }

  return current.startsWith('/') ? current : fallback;
}
