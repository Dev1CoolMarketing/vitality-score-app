import { Webhook } from 'https://esm.sh/standardwebhooks@1.0.0';
import {
  buildSupabaseSendEmailMessages,
  type SupabaseSendEmailHookPayload,
} from '../../../lib/supabase/sendEmailHook.ts';

const DEFAULT_RESEND_API_BASE_URL = 'https://api.resend.com';
const DEFAULT_TSHOTS_SITE_URL = 'https://t-shots.com';
const DEFAULT_VITALITY_SITE_URL = 'https://vitality-score.t-shots.com';
const DEFAULT_SUPPORT_EMAIL = 'team@drvigor.com';

type ResendEmailMessage = ReturnType<typeof buildSupabaseSendEmailMessages>[number];

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function requiredEnv(name: string): string {
  const value = Deno.env.get(name)?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function optionalEnv(name: string, fallback: string): string {
  return Deno.env.get(name)?.trim() || fallback;
}

function readHookSecret(): string {
  const secret = requiredEnv('SEND_EMAIL_HOOK_SECRET');
  return secret.replace(/^v1,whsec_/, '');
}

async function sendWithResend(message: ResendEmailMessage) {
  const apiKey = requiredEnv('RESEND_API_KEY');
  const from = requiredEnv('RESEND_FROM_EMAIL');
  const replyTo = Deno.env.get('RESEND_REPLY_TO')?.trim();
  const resendApiBaseUrl = optionalEnv('RESEND_API_BASE_URL', DEFAULT_RESEND_API_BASE_URL).replace(/\/$/, '');

  const response = await fetch(`${resendApiBaseUrl}/emails`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'User-Agent': 'vitality-score-app/send-email-hook',
    },
    body: JSON.stringify({
      from,
      to: [message.to],
      subject: message.subject,
      html: message.html,
      text: message.text,
      ...(replyTo ? { reply_to: replyTo } : {}),
    }),
  });

  if (response.ok) {
    return;
  }

  const payload = (await response.json().catch(() => null)) as
    | { message?: string; name?: string }
    | null;
  const messageText =
    payload?.message ||
    payload?.name ||
    `Resend request failed with status ${response.status}.`;
  throw new Error(messageText);
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return jsonResponse({ error: { message: 'Method not allowed' } }, 405);
  }

  try {
    const payloadText = await req.text();
    const webhook = new Webhook(readHookSecret());
    const payload = webhook.verify(
      payloadText,
      Object.fromEntries(req.headers.entries()),
    ) as SupabaseSendEmailHookPayload;

    const messages = buildSupabaseSendEmailMessages(payload, {
      supabaseUrl: requiredEnv('SUPABASE_URL'),
      tshotsSiteUrl: optionalEnv('TSHOTS_SITE_URL', DEFAULT_TSHOTS_SITE_URL),
      vitalitySiteUrl: optionalEnv('VITALITY_SCORE_SITE_URL', DEFAULT_VITALITY_SITE_URL),
      supportEmail: optionalEnv('AUTH_EMAIL_SUPPORT_EMAIL', DEFAULT_SUPPORT_EMAIL),
    });

    for (const message of messages) {
      await sendWithResend(message);
    }

    return jsonResponse({}, 200);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown send-email hook error';
    console.error('[send-email hook]', message);
    return jsonResponse({ error: { message } }, 401);
  }
});
