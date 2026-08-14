export function isNotificationsNativeModuleError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }

  const message = error.message.toLowerCase();
  return (
    message.includes('cannot find native module') ||
    message.includes('native module cannot be null') ||
    message.includes('expopushtokenmanager') ||
    message.includes('exnotifications')
  );
}
