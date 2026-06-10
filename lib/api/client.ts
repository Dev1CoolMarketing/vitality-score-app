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
