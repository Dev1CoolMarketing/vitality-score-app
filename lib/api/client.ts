import { API_BASE_URL } from '../config';

export const COOKIE_AUTH_TOKEN = '__cookie__';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly body?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

type RequestMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

interface RequestOptions {
  method?: RequestMethod;
  body?: unknown;
  token?: string;
  headers?: Record<string, string>;
}

/**
 * Backend error strings are written for operators, not end users. A dropped or expired
 * session surfaces as "Missing bearer token", which tells a visitor nothing they can act
 * on and reads like a crash. Map the auth and transport failures to copy someone can
 * actually use; everything else keeps its own message, which callers still match on
 * (e.g. the 409 username-collision retry in app/(auth)/onboarding.tsx).
 *
 * The raw message stays on the ApiError for logging -- this only changes what is shown.
 */
export function toUserFacingError(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    if (error.status === 401 || error.status === 403) {
      return 'Your session has expired. Please sign in again.';
    }
    if (error.status === 0) {
      return 'We could not reach the server. Check your connection and try again.';
    }
    if (error.status >= 500) {
      return fallback;
    }
  }
  return error instanceof Error ? error.message : fallback;
}

export async function apiRequest<TResponse>(path: string, options: RequestOptions = {}): Promise<TResponse> {
  const { method = 'GET', body, token, headers = {} } = options;
  const requestHeaders: Record<string, string> = {
    Accept: 'application/json',
    ...headers,
  };

  const requestInit: RequestInit = { method, credentials: 'include' };

  if (body !== undefined) {
    requestHeaders['Content-Type'] = 'application/json';
    requestInit.body = JSON.stringify(body);
  }

  if (token && token !== COOKIE_AUTH_TOKEN) {
    requestHeaders.Authorization = `Bearer ${token}`;
  }

  requestInit.headers = requestHeaders;

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, requestInit);
  } catch (error) {
    throw new ApiError(0, 'Network request failed', error);
  }

  let parsed: any = null;
  const responseText = await response.text();
  if (responseText) {
    try {
      parsed = JSON.parse(responseText);
    } catch {
      parsed = responseText;
    }
  }

  if (!response.ok) {
    const message = typeof parsed?.message === 'string' ? parsed.message : 'Request failed';
    throw new ApiError(response.status, message, parsed);
  }

  return parsed as TResponse;
}
