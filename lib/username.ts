/**
 * Username building blocks for onboarding.
 *
 * The username is the user's own nickname plus five random digits, composed on the
 * client so onboarding can preview and reroll it before a customer profile
 * exists. The server only generates its own name when the client supplies none,
 * and accepts any supplied value that passes its format check.
 */

/** Backend caps the stored username at 40 characters. */
export const MAX_USERNAME_LENGTH = 40;

/**
 * Leaves ample room for the underscore and digits inside MAX_USERNAME_LENGTH, so a
 * nickname is never truncated.
 */
export const MAX_NICKNAME_LENGTH = 16;

export const MIN_NICKNAME_LENGTH = 1;

export const HANDLE_SUFFIX_DIGITS = 5;

/** The random half of the username, always exactly five digits, e.g. `04821`. */
export function generateHandleSuffix(): string {
  return Math.floor(Math.random() * Math.pow(10, HANDLE_SUFFIX_DIGITS))
    .toString()
    .padStart(HANDLE_SUFFIX_DIGITS, '0');
}

/** Nicknames may contain letters and underscores only. */
export function isValidNickname(value: string): boolean {
  const trimmed = value.trim();
  return (
    trimmed.length >= MIN_NICKNAME_LENGTH &&
    trimmed.length <= MAX_NICKNAME_LENGTH &&
    /^[A-Za-z_]+$/.test(trimmed)
  );
}

/** Lowercase nickname matching the validated input format. */
export function toNicknameSlug(value: string): string {
  return value.trim().toLowerCase();
}

/** The user's nickname plus five random digits: `ironhorse_04821`. */
export function composeUsername(nickname: string, suffix: string): string {
  const slug = toNicknameSlug(nickname);
  if (!slug) {
    return suffix;
  }
  return `${slug}_${suffix}`.slice(0, MAX_USERNAME_LENGTH).replace(/_+$/, '');
}
