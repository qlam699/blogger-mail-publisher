# Gmail Connection

## 1. Overview

Connects a Gmail account to the app through Composio OAuth and reports whether a usable connection exists. The connection is required for [publishing](blogger-publishing.md). The app never handles Gmail credentials or tokens itself; Composio stores them under a single Composio user ID.

## 2. Business Rules

- One shared Composio user ID for the whole app: `COMPOSIO_USER_ID` or `local-user` (`getComposioUserId` in `src/lib/env.ts`). Changing it orphans the existing connection and requires reconnecting.
- A user is "connected" when Composio lists at least one `gmail` connected account for that user with `status === "ACTIVE"` and `isDisabled` falsy.
- The OAuth callback URL is `getAppUrl()`: `NEXT_PUBLIC_APP_URL` → `https://${VERCEL_URL}` → `http://localhost:3000`.
- `COMPOSIO_API_KEY` must be a Composio **Project API key**; keys starting with `ck_` (consumer/MCP keys) are rejected with an explanatory Vietnamese error.

## 3. User Flow

1. On page load, `PublisherForm` calls `GET /api/auth/status` and shows a badge: "Đang kiểm tra..." (loading), "Đã kết nối", or "Chưa kết nối". The Composio user ID is displayed.
2. While not connected (including while loading), "Kết nối Gmail" and "Kiểm tra lại" buttons are shown.
3. "Kết nối Gmail" → `POST /api/auth/connect` → opens the returned Composio URL in a new tab (`noopener,noreferrer`) and shows a success hint to recheck after OAuth.
4. After finishing OAuth, the user clicks "Kiểm tra lại", which re-runs the status check. There is no automatic polling.

## 4. Technical Implementation

- `src/lib/composio.ts`
  - `getComposio()` — lazy singleton `Composio` client (API key from env; auto file upload enabled for the temp dir, used by publishing).
  - `isGmailConnected(userId)` — `connectedAccounts.list({ userIds: [userId], toolkitSlugs: ["gmail"] })`, then the ACTIVE/not-disabled check.
  - `createGmailConnectUrl(userId)` — `composio.create(userId)` → `session.authorize("gmail", { callbackUrl: getAppUrl() })` → returns `redirectUrl`; throws if missing.
- `src/lib/env.ts` — `getComposioApiKey`, `getComposioUserId`, `getAppUrl`, `formatComposioError` (maps "Invalid API key" / `APIKey_InvalidAPIKey` to a help message).
- UI: status card and handlers `loadAuthStatus`, `handleConnectGmail` in `src/components/PublisherForm.tsx`.

## 5. API Specification

### `GET /api/auth/status`

- Request: none.
- 200: `{ gmailConnected: boolean, userId: string }` (type `AuthStatusResponse` in `src/types/post.ts`).
- 500: `{ error: string }` (formatted by `formatComposioError`).

### `POST /api/auth/connect`

- Request: no body.
- 200: `{ connectUrl: string }` — Composio-hosted OAuth URL.
- 500: `{ error: string }` — e.g. missing/invalid `COMPOSIO_API_KEY`, or "Không lấy được link kết nối Gmail từ Composio."

## 6. Dependencies and Integrations

- Composio (`@composio/core`) Gmail toolkit.
- Consumed by [blogger-publishing.md](blogger-publishing.md) (`/api/send` calls `isGmailConnected` before sending).

## 7. Configuration

`COMPOSIO_API_KEY` (required), `COMPOSIO_USER_ID`, `NEXT_PUBLIC_APP_URL`, `VERCEL_URL` — see [architecture.md](../architecture.md#configuration-management).

## 8. Permissions and Security

- Both endpoints are unauthenticated. Any visitor can start an OAuth flow or see the status and the Composio user ID.
- All visitors share the single connected Gmail account (single-tenant design).
- On Vercel without `NEXT_PUBLIC_APP_URL`, the callback is the per-deployment `VERCEL_URL`, not necessarily the production domain. Reconnect Gmail after domain changes.

## 9. Error Handling and Edge Cases

- If the status request fails, the UI shows the error and treats Gmail as not connected.
- A connected account that is `INITIATED`, `EXPIRED`, or disabled counts as not connected.
- Using a `ck_` key fails fast in `getComposioApiKey` before any network call.

## 10. Testing

No automated tests. Manual check: run `pnpm dev`, click "Kết nối Gmail", complete OAuth, click "Kiểm tra lại", and confirm the badge shows "Đã kết nối".

## 11. Source Code References

- `src/app/api/auth/status/route.ts`
- `src/app/api/auth/connect/route.ts`
- `src/lib/composio.ts`
- `src/lib/env.ts`
- `src/components/PublisherForm.tsx` (status card, `loadAuthStatus`, `handleConnectGmail`)

## 12. Change History

- Initial implementation: Composio OAuth connect + status check.
