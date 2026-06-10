import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import {
  SUPABASE_ANON_KEY,
  SUPABASE_URL,
  getMissingCriticalEnvKeys,
  getRuntimeConfigSnapshot,
} from '@/lib/config';
import { getTraceErrorDetails, recordStartupTrace } from '@/lib/startupTrace';

export const SUPABASE_UNAVAILABLE_MESSAGE =
  'Authentication is temporarily unavailable in this build. Please try again later.';

let cachedClient: SupabaseClient | null = null;
let initializationError: Error | null = null;

function createConfigurationError() {
  const missingKeys = getMissingCriticalEnvKeys();
  if (missingKeys.length > 0) {
    return new Error(`Missing Supabase config: ${missingKeys.join(', ')}`);
  }

  return new Error('Supabase initialization failed');
}

export function getSupabaseClient() {
  if (cachedClient) {
    return cachedClient;
  }

  if (initializationError) {
    return null;
  }

  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    initializationError = createConfigurationError();
    recordStartupTrace('supabase_config_missing', {
      missingKeys: getMissingCriticalEnvKeys(),
      config: getRuntimeConfigSnapshot(),
    });
    return null;
  }

  try {
    cachedClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
    recordStartupTrace('supabase_client_initialized', {
      supabaseUrlHost: getRuntimeConfigSnapshot().supabaseUrlHost,
    });
    return cachedClient;
  } catch (error) {
    initializationError =
      error instanceof Error ? error : new Error(typeof error === 'string' ? error : 'Supabase initialization failed');
    recordStartupTrace('supabase_client_initialization_failed', getTraceErrorDetails(initializationError));
    return null;
  }
}

export function getSupabaseInitErrorMessage() {
  getSupabaseClient();
  return initializationError?.message ?? null;
}

export function getSupabaseUserFacingErrorMessage() {
  return SUPABASE_UNAVAILABLE_MESSAGE;
}

export function requireSupabaseClient() {
  const client = getSupabaseClient();
  if (client) {
    return client;
  }

  throw initializationError ?? createConfigurationError();
}
