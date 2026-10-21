/**
 * Google Sign-In needs an iOS URL scheme, which is the iOS OAuth client id with its parts
 * reversed (`123-abc.apps.googleusercontent.com` -> `com.googleusercontent.apps.123-abc`).
 *
 * Shared by app.config.js (prebuild) and configure-app-variant.js (the checked-in native
 * project), so EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID stays the single source of truth.
 * Returns null when the id is unset -- the sign-in button hides itself in that case.
 */
const GOOGLE_CLIENT_ID_SUFFIX = '.apps.googleusercontent.com';

const googleIosUrlScheme = (clientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID) => {
  const trimmed = clientId?.trim();
  if (!trimmed) return null;
  if (!trimmed.endsWith(GOOGLE_CLIENT_ID_SUFFIX)) {
    throw new Error(
      `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID must end with "${GOOGLE_CLIENT_ID_SUFFIX}". Got: ${trimmed}`,
    );
  }
  return `com.googleusercontent.apps.${trimmed.slice(0, -GOOGLE_CLIENT_ID_SUFFIX.length)}`;
};

module.exports = { googleIosUrlScheme };
