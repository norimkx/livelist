# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

LiveList — a Japanese-language web app for tracking live-event/concert attendance. Next.js 14 (App Router, TypeScript) + Prisma/PostgreSQL, deployed to Railway via Docker. UI text, labels, and commit-adjacent content are in Japanese; keep new user-facing strings in Japanese for consistency.

## Commands

```bash
npm run dev              # start dev server (localhost:3000)
npm run build             # production build
npm run lint               # next lint
npm run typecheck          # tsc --noEmit
npm test                    # vitest run (unit + regression tests)
npm run test:watch          # vitest, watch mode
npm run test:e2e            # playwright e2e/regression suite (WebKit + Firefox, headless)
npm run test:e2e:ui         # same suite in Playwright's interactive UI mode, for manually driving WebKit/Firefox

npx prisma migrate dev --name <name>   # create/apply a migration locally
npx prisma generate                     # regenerate the Prisma client after schema changes
npm run prisma:deploy                   # apply pending migrations (used in docker-entrypoint.sh)
npm run prisma:seed                     # seed sample data (prisma/seed.ts)
```

Tests use Vitest (`vitest.config.ts`), colocated with their source as `*.test.ts` (e.g. `lib/format.ts` → `lib/format.test.ts`). Coverage focuses on the pure logic in `lib/` (date/time normalization, validation, ics export, auth token logic, recap math) and the Server Actions in `app/actions/` (Prisma mocked via `vi.mock("@/lib/prisma", ...)`, since the client is a module-level singleton with no DI seam) — in particular `app/actions/stats.test.ts` pins the KPI/href-sync invariant described below. `lib/event-filters.ts` and `lib/calendar-grid.ts` hold filter/sort and calendar-grid logic extracted out of the two client components that use them, specifically so it's unit-testable. `.github/workflows/ci.yml` runs typecheck/lint/test/build plus a `docker build` validation on every push to `main` and every PR; it does not deploy (Railway's own GitHub integration handles that separately).

Local setup requires a running PostgreSQL instance with `DATABASE_URL` set in `.env` (copy from `.env.example`), plus `SESSION_SECRET` and `WEBAUTHN_RP_ID`/`WEBAUTHN_RP_NAME`/`WEBAUTHN_ORIGIN` for passkey auth.

**E2E (Playwright)**: `playwright.config.ts` runs `e2e/*.spec.ts` against real WebKit and Firefox engines (`mobile-safari`/`desktop-safari`/`desktop-firefox`/`mobile-firefox` projects — no Chromium, since that's what's used during normal dev anyway), primarily so iOS-only WebKit rendering bugs (native date-input fallback, time-field overflow — see `105c1b6`) can be checked locally without an iOS device. Auth is passkey-only and WebKit doesn't support Playwright's CDP virtual-authenticator domain, so `e2e/auth.setup.ts` bypasses the WebAuthn ceremony entirely: it mints a session cookie directly via `lib/auth.ts`'s `createSessionToken` for the seeded `dev` user (`prisma/seed.ts`) and injects it as `storageState`, rather than driving a real passkey registration/login flow. Requires the local Postgres to have that seed user (`npm run prisma:seed`), and requires the host to have Playwright's WebKit/Firefox system dependencies installed (`npx playwright install-deps webkit firefox`, needs `sudo`) — not part of `npm install`, and out of scope for CI/Docker for now.

## Architecture

**Auth**: multi-user, passkey-only (WebAuthn via `@simplewebauthn/server`/`@simplewebauthn/browser`), not a shared password. `middleware.ts` gates every route except `/login`, `/register`, `/recover`, and `/api/calendar/[token].ics` (calendar apps can't do an interactive login, so the feed is a per-user unguessable URL instead — see below). The session cookie is a signed, self-expiring `{uid, exp}` payload (`lib/auth.ts`'s `signPayload`/`verifyPayload`, `createSessionToken`/`verifySessionToken`) HMAC'd with `SESSION_SECRET` via Web Crypto (not `node:crypto`) so the same code runs in both the Edge middleware runtime and normal server code. No session store — rotating `SESSION_SECRET` invalidates all existing cookies automatically. The same `signPayload`/`verifyPayload` primitives back the short-lived WebAuthn-ceremony and recovery-session cookies in `app/actions/auth.ts`. `lib/session.ts`'s `requireUserId()`/`getCurrentUser()` additionally check the user's DB `status` on every call (not just the cookie) so an Admin's lock takes effect immediately rather than waiting for the token to expire; `requireAdmin()` layers a `role === "ADMIN"` check on top, used at the top of every `app/actions/admin.ts` function in addition to the `/admin` page itself (defense in depth, not just a page-level gate).

**Multi-tenancy**: every `Event` has a `userId` and all reads/writes go through `requireUserId()` first — there is no cross-user data access anywhere; see every function in `app/actions/events.ts`/`app/actions/stats.ts` for the pattern (`updateEvent`/`deleteEvent` use `updateMany`/`deleteMany` with `{id, userId}` in `where` rather than `update`/`delete`, since ownership can't be expressed in a plain unique-field `where`). New per-user data or new Prisma queries against `Event` must follow this same scoping — a missed `userId` filter is a cross-user data leak, not just a bug.

**Registration is invite-only** (`app/actions/auth.ts`'s `getRegistrationOptions`/`verifyRegistration`, `Invite` model): `/register` requires a valid `?invite=<token>` unless the `User` table is empty, in which case that one registration is exempt and becomes `role: "ADMIN"` (the bootstrap path for a fresh deployment — see `verifyRegistration`'s transaction). One invite can be redeemed by multiple people up to `Invite.maxUses`; Admins manage invites and lock/delete users from `/admin` (`app/actions/admin.ts`), all gated by `requireAdmin()`.

**Account recovery**: since there's no password fallback, `RecoveryCode` (10 single-use, SHA-256-hashed codes shown once at registration/regeneration — see `lib/recovery-codes.ts`) is the only recovery path for a lost/replaced device, via `/recover` → `verifyRecoveryCode` → `completeRecovery` (registers a fresh passkey under a short-lived recovery-session cookie).

**Date/time model** — the trickiest invariant in the codebase, used consistently across stats, filtering, ics export, and the calendar view:
- `eventDate` is stored as a `DateTime` but always normalized to **UTC-midnight representing the JST calendar day** (see `toJstMidnightUtc` in `lib/format.ts`, applied in `lib/validation.ts`'s zod transform on write). Read code should treat `eventDate`'s UTC Y/M/D components as the actual JST calendar date — never apply further timezone conversion to it.
- `openTime`/`startTime`/`endTime` are separate plain `"HH:mm"` strings (`lib/time.ts`), not combined into `eventDate`, because an event's end can cross midnight (`isOvernightEnd` boolean flags this). `lib/time.ts` has the HH:mm arithmetic helpers (`addHoursToTime`, `isOvernight`, `defaultEndTime`).
- "Today" for any JST-based comparison (upcoming/past splits, dashboard stats) must go through `toJstMidnightUtc(new Date())`, not a raw `new Date()`, or comparisons will be off near JST midnight when the server runs in UTC.
- ics export (`lib/ics.ts`) reconstructs real UTC instants from the JST wall-clock date + HH:mm time via `date-fns-tz`'s `fromZonedTime`, separately from the storage-side invariant above.

**Data layer**: `prisma/schema.prisma` has `Event` (owned via `userId`), `User` (`role`: ADMIN/MEMBER, `status`: ACTIVE/LOCKED, `calendarFeedToken` — the per-user ics secret), `Passkey` (a user can register several, one per device), `Invite`, and `RecoveryCode`. All mutations go through Server Actions in `app/actions/` (`events.ts`, `stats.ts`, `auth.ts`, `passkeys.ts`, `admin.ts`), not API routes; `app/api/calendar/[token]/route.ts` is the only real API route, needed because it's an external subscription URL rather than a client fetch — it resolves `token` to a `User` via `calendarFeedToken` instead of a session cookie. Server actions return a discriminated `ActionResult<T>` (`{ok: true, data}` / `{ok: false, error, fieldErrors?}`) rather than throwing, and call `revalidatePath("/")` + `revalidatePath("/events")` (or `/settings`, `/admin`) after writes.

**Validation**: `lib/validation.ts`'s `eventFormSchema` (zod) is the single source of truth for event input shape, shared between the client form and server actions. Its `eventDate` transform is where the JST-midnight normalization happens.

**Events page filter/view architecture** (`components/events/events-page-client.tsx`): a client component holding all filter/sort/view state (`useState`, optionally seeded from `initialFilters` passed down from the `/events` Server Component via URL search params — see `app/events/page.tsx`). Filtering and sorting happen client-side over a full `initialEvents` array fetched once server-side, not via re-fetching per filter change; the filter predicate and sort comparator themselves live in `lib/event-filters.ts` (`filterEvents`/`sortEvents`/`compareEvents`), extracted out of the component so they're unit-testable. Three view modes — list, card, calendar — with list disabled on mobile (`components/events/use-is-mobile.ts`, a `matchMedia`-based hook) since its columns don't fit narrow screens; a `PENDING_STATUS` pseudo ticket-status value (exported from `lib/event-filters.ts`) represents the combined `NOT_PURCHASED`/`APPLIED` filter exposed in the UI, backed by the shared `PENDING_TICKET_STATUSES` constant in `lib/constants.ts` that `app/actions/stats.ts`'s `pendingTicketCount` also reads — keep both in sync. `components/events/event-calendar-view.tsx` is a hand-built month grid (not react-day-picker) using the same UTC-date-arithmetic invariant as the rest of the app; the grid/month-cursor math itself lives in `lib/calendar-grid.ts` (`buildMonthGrid`/`addMonths`/`dateKey`) for the same testability reason.

**Dashboard KPIs** (`app/actions/stats.ts`, consumed by `app/page.tsx`): each KPI card's displayed count and its click-through `href` filter must stay in sync (e.g. "yyyy年の参加数" counts the whole year, not just past events, because that's what its link filters to) — when changing one, check the other. This specific invariant is pinned by a regression test in `app/actions/stats.test.ts`. `components/dashboard/kpi-card.tsx` supports an optional `href` (wraps the card in a link) and inline `note` (secondary count shown beside the value, not stacked below it, to keep card heights uniform).

**Shared UI primitives** (`components/ui/`): shadcn/ui-style components built on Radix primitives + `cn()` (`lib/utils.ts`, `clsx` + `tailwind-merge` — safe to pass conflicting Tailwind classes, the last one wins). `components/ui/calendar.tsx` wraps react-day-picker v8; enabling year/month dropdown navigation requires passing both `fromYear`/`toYear` (react-day-picker silently falls back to plain button navigation if only one bound or `captionLayout` is set without both).

**Deploy**: multi-stage Dockerfile building a Next.js `standalone` output; `docker-entrypoint.sh` runs `prisma migrate deploy` before starting the server (invoked as `node node_modules/prisma/build/index.js` directly, not via the `.bin/prisma` symlink, because the symlink's `__dirname` resolution breaks after the cross-stage copy). Railway config (`railway.json`) points at the Dockerfile build.
