import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const TRACE_KEY = 'tmaps.startup.trace';
const MAX_TRACE_ENTRIES = 50;
const MAX_DETAIL_LENGTH = 2000;

type StartupTraceEntry = {
  at: string;
  event: string;
  details?: string;
};

let cachedEntries: StartupTraceEntry[] | null = null;
let globalHandlersInstalled = false;
let unhandledRejectionListenerInstalled = false;

function truncate(value: string, maxLength = MAX_DETAIL_LENGTH) {
  return value.length > maxLength ? `${value.slice(0, maxLength)}…` : value;
}

function normalizeValue(value: unknown): unknown {
  if (value instanceof Error) {
    return {
      name: value.name,
      message: value.message,
      stack: value.stack ? truncate(value.stack) : undefined,
    };
  }

  if (Array.isArray(value)) {
    return value.slice(0, 20).map(normalizeValue);
  }

  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>).slice(0, 20);
    return Object.fromEntries(entries.map(([key, entryValue]) => [key, normalizeValue(entryValue)]));
  }

  if (typeof value === 'function') {
    return `[function ${value.name || 'anonymous'}]`;
  }

  if (typeof value === 'string') {
    return truncate(value);
  }

  return value;
}

function serializeDetails(details?: Record<string, unknown>) {
  if (!details) {
    return undefined;
  }

  try {
    return truncate(JSON.stringify(normalizeValue(details)));
  } catch {
    return truncate(String(details));
  }
}

async function readStoredEntries() {
  if (cachedEntries) {
    return cachedEntries;
  }

  try {
    if (Platform.OS === 'web') {
      if (typeof window === 'undefined' || !window.localStorage) {
        cachedEntries = [];
        return cachedEntries;
      }
      const raw = window.localStorage.getItem(TRACE_KEY);
      cachedEntries = raw ? ((JSON.parse(raw) as StartupTraceEntry[]) ?? []) : [];
      return cachedEntries;
    }

    const raw = await SecureStore.getItemAsync(TRACE_KEY);
    cachedEntries = raw ? ((JSON.parse(raw) as StartupTraceEntry[]) ?? []) : [];
    return cachedEntries;
  } catch {
    cachedEntries = [];
    return cachedEntries;
  }
}

async function persistEntries(entries: StartupTraceEntry[]) {
  try {
    const payload = JSON.stringify(entries.slice(-MAX_TRACE_ENTRIES));
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(TRACE_KEY, payload);
      }
      return;
    }

    await SecureStore.setItemAsync(TRACE_KEY, payload);
  } catch {
    // Swallow persistence failures; tracing must never crash startup.
  }
}

async function appendEntry(entry: StartupTraceEntry) {
  const entries = await readStoredEntries();
  const nextEntries = [...entries, entry].slice(-MAX_TRACE_ENTRIES);
  cachedEntries = nextEntries;
  await persistEntries(nextEntries);
}

export function getTraceErrorDetails(error: unknown): Record<string, unknown> {
  if (error instanceof Error) {
    return {
      errorName: error.name,
      errorMessage: error.message,
      errorStack: error.stack ? truncate(error.stack) : undefined,
    };
  }

  return {
    errorMessage: typeof error === 'string' ? truncate(error) : truncate(JSON.stringify(normalizeValue(error))),
  };
}

export function recordStartupTrace(event: string, details?: Record<string, unknown>) {
  const entry: StartupTraceEntry = {
    at: new Date().toISOString(),
    event,
    details: serializeDetails(details),
  };

  console.info(`[startup] ${event}`, details ?? {});
  void appendEntry(entry);
}

export async function readStartupTrace() {
  return readStoredEntries();
}

export async function clearStartupTrace() {
  cachedEntries = [];

  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(TRACE_KEY);
      }
      return;
    }

    await SecureStore.deleteItemAsync(TRACE_KEY);
  } catch {
    // Ignore cleanup failures.
  }
}

export function installGlobalStartupErrorHandlers() {
  if (!globalHandlersInstalled) {
    globalHandlersInstalled = true;
    recordStartupTrace('startup_trace_handlers_installed', { platform: Platform.OS });

    const errorUtils = (globalThis as {
      ErrorUtils?: {
        getGlobalHandler?: () => ((error: Error, isFatal?: boolean) => void) | undefined;
        setGlobalHandler?: (handler: (error: Error, isFatal?: boolean) => void) => void;
      };
    }).ErrorUtils;

    if (errorUtils?.getGlobalHandler && errorUtils.setGlobalHandler) {
      const previousHandler = errorUtils.getGlobalHandler();
      errorUtils.setGlobalHandler((error: Error, isFatal?: boolean) => {
        recordStartupTrace('global_js_error', {
          isFatal: Boolean(isFatal),
          ...getTraceErrorDetails(error),
        });
        previousHandler?.(error, isFatal);
      });
    }
  }

  if (!unhandledRejectionListenerInstalled) {
    const addEventListener = (globalThis as {
      addEventListener?: (type: string, handler: (event: any) => void) => void;
    }).addEventListener;

    if (typeof addEventListener === 'function') {
      unhandledRejectionListenerInstalled = true;
      addEventListener('unhandledrejection', (event: any) => {
        recordStartupTrace('unhandled_promise_rejection', {
          reason: normalizeValue(event?.reason),
        });
      });
    }
  }
}
