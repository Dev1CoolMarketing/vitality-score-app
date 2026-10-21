import { apiRequest } from './client';

export type ClientErrorReport = {
  /** Which flow failed, e.g. 'social_signin'. */
  scope: string;
  /** Stable machine-readable cause, e.g. 'audience_rejected'. */
  code: string;
  /** Raw provider/server text. Redacted before sending. */
  message?: string;
  platform?: 'ios' | 'android' | 'web';
  appVersion?: string;
  provider?: string;
};

const EMAIL_RE = /[\w.+-]+@[\w-]+\.[\w.-]+/g;
const JWT_RE = /\beyJ[\w-]+\.[\w-]+\.[\w-]+/g;
// Google/Apple opaque access tokens (ya29.*, and long bearer-ish blobs after token=).
const OPAQUE_TOKEN_RE = /\b(?:ya29|1\/\/)[\w-]{10,}/g;
const TOKEN_ASSIGN_RE = /\b(token|access_token|id_token|secret|password)=\S+/gi;
// E.164 and loosely-formatted phone numbers, which OTP/phone errors quote.
const PHONE_RE = /\+?\d[\d\s().-]{7,}\d/g;
const MAX_MESSAGE = 500;

/**
 * Strip anything user-identifying before a message leaves the device.
 *
 * Provider errors sometimes quote the address that failed, and token errors can quote the
 * token itself. Neither belongs in a server log, so both are redacted here rather than
 * relying on the backend to do it.
 */
export function redactErrorMessage(message: string): string {
  return message
    .replace(EMAIL_RE, '[email]')
    .replace(JWT_RE, '[token]')
    .replace(OPAQUE_TOKEN_RE, '[token]')
    .replace(TOKEN_ASSIGN_RE, '$1=[redacted]')
    .replace(PHONE_RE, '[phone]')
    .slice(0, MAX_MESSAGE);
}

/**
 * Report a failure the user should not have to read.
 *
 * Fire-and-forget by design: diagnostics must never block, slow, or break the flow that is
 * already failing. Errors here are swallowed deliberately -- if the network is the reason
 * sign-in failed, reporting it will fail too, and that must not surface a second error.
 */
export function reportClientError(report: ClientErrorReport): void {
  const payload: ClientErrorReport = {
    ...report,
    message: report.message ? redactErrorMessage(report.message) : undefined,
  };
  void apiRequest('/diagnostics/client-error', { method: 'POST', body: payload }).catch(() => {
    // Intentionally silent.
  });
}
