# Zernio Logs — integration preview

Design Read: internal Marketingku dashboard for Vanza and Reva, existing light blue/white visual language, ENERGY 1 / RHYTHM 2 / MOTION 1. Preserve DESIGN.md. Anti-Slop v4.1.0 during, scoped UI changes only.

## Environment
Set ZERNIO_API_KEY as an encrypted Vercel environment variable, never source code.
Set ZERNIO_LOGS_ENABLED=true only in an isolated environment after review.
Set CRON_SECRET to a strong random secret, stored server-side. Production Vercel cron is configured for 02:00 UTC (09:00 WIB); preview manual sync is available to Head. Confirm cron plan limits before merge. Existing Redis variables remain unchanged; preview must use a separate Redis namespace or instance. For local SQLite, use a separate CONTENT_STUDIO_DATA directory. No publishing writes are performed.

## Workflow
Head links an existing Terjadwal/Tayang content item to its exact Zernio post ID via Tracker Konten. Link is a manual correlation, not approval. Future scheduling workflow should create the link automatically after a successful authorized create-post request. No title-based guesses.
Head opens Log Aktivitas and clicks Sinkronkan Zernio. Cron calls the same read-only service. It fetches the last 24h, fixed from/to, 100 per page, at most four pages; truncation is visible. Local cache keeps at most 300 entries and 30 days, not a complete archive. Eight linked posts per run are checked oldest-first. Only Get Post with all platforms successful advances Terjadwal to Tayang. Other outcomes show provider detail without overriding human stage. No auto-retry publishing, no scheduling, no self-approval. Shayla can report saved log counts, HTTP failure categories and recommendations using a deterministic Head-only route. No raw provider bodies or error text are passed into the model. No webhook ingestion in this implementation; scheduled polling is reconciliation. For a high-volume deployment, replace bounded cache with durable cursor-based event storage.

## Tests and gate
Run npm test using Node.js 24, then inspect existing tracker and activity screens on desktop/mobile, keyboard navigation, errors, empty and loading state. Verify session and Head permissions, cron secret, disabled flag, preview Redis isolation. Live smoke test: in a trusted environment with the key already set, run node --env-file-if-exists=.env --input-type=module -e "import {zernioClient} from './zernio-logs.mjs'; const x=await zernioClient().list({type:'all',limit:1,days:1}); console.log({ok:Array.isArray(x.logs),count:x.logs?.length})" (also set ZERNIO_LOGS_ENABLED=true). Do not print response bodies. The API v1 endpoint is explicitly requested; isolate adapter for migration. Docs: https://docs.zernio.com/llms.txt and https://docs.zernio.com/logs/list-logs and https://docs.zernio.com/posts/get-post .

Delivery gate status: pending verification, not approved for production. Functional tests, visual checks, and live account call must be evidenced before marking PASS. No production merge.
