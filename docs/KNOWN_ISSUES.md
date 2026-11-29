# Known issues

- Production Supabase target, migration history, backups, Realtime delivery and staff sessions have not been verified in this workspace.
- Vercel project configuration and production URL are not configured here.
- No provider credential is available for live AI transcription or extraction validation.
- Physical Android and iOS installation, microphone permission, real-shop network behavior, 80 mm printer alignment and A4 printer output require user verification.
- Application-level per-staff AI usage quotas require a durable shared limiter before a high-volume deployment. Provider rate limits are propagated to the UI.
- Production CSP permits the configured Supabase HTTPS and WebSocket origins once deployment configuration is present. Verify Realtime connection in the target browser after deployment.

