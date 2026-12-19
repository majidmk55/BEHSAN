# BEHSAN

Local Persian RTL healthcare website and Payload CMS. This is a development candidate, PARTIAL / NOT_QUALIFIED. Phase 1 is manual and Phase 2 is disabled.

## Run locally

Use Node 24.24.0, pnpm 10.34.10 and PostgreSQL 17.12. Install with pnpm install --frozen-lockfile. Provide DATABASE_URL and PAYLOAD_SECRET privately through the environment. The database must be separately authorized and initialized using the existing migrations. Never commit credentials or database dumps.

Run pnpm run build, then pnpm exec next start --hostname 127.0.0.1 --port 3100. Open the local site and /admin. For another loopback port set BEHSAN_LOCAL_ORIGIN to its exact HTTP origin.

## Qualification

The included QA runner creates a new disposable PostgreSQL cluster using synthetic data, verifies its identity and role, applies the existing migration chain, runs the loopback CMS tests and removes only its own cluster. On Windows set BEHSAN_PG_BIN to the PostgreSQL 17 bin directory and optionally BEHSAN_NODE to node.exe. Build first, then run python qa/run-isolated.py. The runner requires local PostgreSQL executables and does not use owner databases.

See qualification-summary.json for the observed scope. Real CMS testing used synthetic records. Medical, legal, business, media-rights and independent acceptance remain pending. The legacy templates and illustrative assets are private-preview candidates and have not received publication approval. Do not deploy or publish content.

Historical qualification scripts may target pre-existing local databases. Review their guards before use. The isolated runner is the intended QA entry point.
