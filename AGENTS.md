<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

## Fast module APIs (Mython)

When adding or changing a feature page:

1. **One round-trip per screen** — Prefer `GET /api/<module>/overview` (or `page`) that returns everything the first paint needs. Avoid N+1 client fetches (e.g. list + per-id detail).
2. **Split heavy from light** — Dashboard pattern: critical shell first, lazy secondary (`/api/dashboard/context`). Do not bolt RSS, geocode, or AI onto summary routes.
3. **Cap lists** — Use `LIST_LIMITS` in `lib/api/list-limits.ts` on `findMany`; paginate later if needed.
4. **Targeted Prisma** — `select` / `take` / parallel `Promise.all`; never call `loadDashboardSummary` unless the home dashboard (or a true cross-module aggregate) needs it.
5. **UI: stale-while-revalidate** — First visit shows skeleton; filter/search/month changes keep old rows visible with a subtle refresh state (see finance, notes, bookmarks, reminders).
6. **Keep legacy endpoints** — Narrow routes (`/api/finance/summary`, etc.) can remain for tools/CRUD; new UIs should use overview routes.
