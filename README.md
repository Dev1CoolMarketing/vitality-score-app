# Vitality Score App

Standalone Expo repo cloned from `t-maps/apps/mobile` and trimmed to the vitality score, tracking, account, notifications, and legal flows.

## Local setup

1. Install dependencies.

   ```bash
   npm install
   ```

2. Start Expo.

   ```bash
   npx expo start
   ```

3. Use the copied local `.env` for the same backend/runtime environment as the source app.

## Notes

- This repo vendors the small shared `@tshots/design-system` and `@tshots/shared` packages locally so it can install independently from the old monorepo.
- Expo, EAS, and environment configuration were intentionally kept aligned with the source app for now.
- If this becomes a separately shipped app, update `app.json`, deep-link values, bundle/package identifiers, and the Expo project ID before production release.
