let currentPushToken: string | null = null;

export function getCurrentPushToken() {
  return currentPushToken;
}

export function rememberPushToken(token: string) {
  currentPushToken = token.trim();
}

export function clearCurrentPushToken() {
  currentPushToken = null;
}
