# Environment setup

Do not copy live secrets into chat, source files, GitHub, logs or screenshots. Use the ignored local .env or Vercel's encrypted environment settings. The example file lists existing and planned settings separately. Its values are placeholders and are not production credentials.

1. Keep production settings intact. In Preview, configure a dedicated Redis instance or a verified distinct namespace and separate initial login passwords. Do not use the default production namespace.
2. Configure ZERNIO_API_KEY and CRON_SECRET in the trusted secret interface. Generate CRON_SECRET locally using a cryptographically secure random generator; do not print it into chat. Enable ZERNIO_LOGS_ENABLED=true only in the isolated environment.
3. Copy .env.example to an ignored .env for local testing. Set the needed values directly in that file, never commit it. Run npm run env:check. The checker prints presence states only, not values; it does not verify connectivity.
4. Run npm test under Node.js 24. Follow ZERNIO-LOGS.md for read-only smoke test and the Anti-Slop Delivery Gate.
5. Existing optional research APIs may be left unset if not used. The future Gemini, Shotstack, storage, orchestration and agent settings are comments until corresponding code exists. Do not provision paid services or activate automatic publishing without approval.
6. Deployment requires a separate production approval after tests, secret configuration and preview review.

No secrets have been provisioned by this commit.
