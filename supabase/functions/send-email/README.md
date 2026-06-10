# Send Email Hook

This Supabase Edge Function replaces the shared project's built-in auth email sending so the same sender can choose a template by request source.

## Required secrets

Set these in the shared Supabase project:

- `SEND_EMAIL_HOOK_SECRET`
- `SUPABASE_URL`
- `RESEND_API_KEY`
- `RESEND_FROM_EMAIL`

Optional:

- `RESEND_REPLY_TO`
- `RESEND_API_BASE_URL`
- `TSHOTS_SITE_URL`
- `VITALITY_SCORE_SITE_URL`
- `AUTH_EMAIL_SUPPORT_EMAIL`

Create a local env file with real values based on `supabase/functions/send-email/.env.example`, then load it with:

```bash
supabase secrets set --env-file /path/to/send-email.env
```

## Deploy

```bash
supabase functions deploy send-email --no-verify-jwt
```

Then configure Auth -> Hooks -> Send Email Hook in the shared Supabase project to use the `send-email` edge function.

## Routing rules

- `brand=vitality` on `redirect_to` wins.
- Otherwise `user.user_metadata.last_auth_brand=vitality` wins.
- Otherwise the hook falls back to the T-Shots template set.

`vitality-score-app` now adds the `brand=vitality` marker to signup, resend verification, and recovery redirects, and stamps `last_auth_brand=vitality` on user metadata for Vitality-owned auth updates.
