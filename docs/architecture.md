# Architecture

Shared architectural information. Feature-level details live in [features/](features/README.md).

## Overview

A single Next.js 16 App Router application containing both the UI (one client-rendered page) and a thin server layer of four Route Handlers. The server layer wraps two external services — Google Gemini (content generation) and Composio (Gmail OAuth + sending). There is no database; all draft state is held in React state on the client, and hero images are written to the OS temp directory on the server.

```mermaid
flowchart LR
  subgraph Browser
    PF[PublisherForm] --> ED[HtmlContentEditor]
    PF --> PP[PreviewPanel]
  end
  subgraph "Next.js server (Route Handlers)"
    AC["/api/auth/connect"]
    AS["/api/auth/status"]
    GN["/api/generate"]
    SD["/api/send"]
  end
  PF -- fetch --> AC & AS & GN & SD
  GN --> GEM[(Google Gemini)]
  GN --> TMP[(os.tmpdir hero .svg)]
  SD --> TMP
  AC & AS & SD --> CMP[(Composio)]
  CMP --> GM[(Gmail)] --> BL[(Blogger email posting)]
```

## Application Layers

| Layer | Location | Responsibility |
|---|---|---|
| Page / layout | `src/app/page.tsx`, `src/app/layout.tsx` | Mounts `PublisherForm`; Geist fonts; `lang="vi"` |
| Client components | `src/components/` | All UI, form state, draft building for manual mode, preview |
| Route handlers | `src/app/api/**/route.ts` | Input validation, call `src/lib` services, JSON responses |
| Services | `src/lib/composio.ts`, `src/lib/generate-post.ts`, `src/lib/gemini.ts`, `src/lib/image-generator.ts` | External SDK calls and orchestration (server-only) |
| Shared utilities | `src/lib/email-html.ts`, `src/lib/hero-svg.ts`, `src/lib/markdown.ts`, `src/lib/api-client.ts`, `src/lib/parse-ai-json.ts`, `src/lib/env.ts` | Pure helpers; the first four are client-safe |
| Types | `src/types/post.ts` | `GeneratedPost`, `GenerateRequest`, `SendRequest`, `AuthStatusResponse` |

## Client State (PublisherForm)

`src/components/PublisherForm.tsx` is the only stateful orchestrator. Key state:

- `mode: "ai" | "manual"` — selects the input form. Switching clears `draft`, `error`, `success` but keeps field values.
- Inputs: `prompt`, `manualTitle`, `manualHtml` (HTML string, owned here and edited by `HtmlContentEditor`), `bloggerEmail`.
- `draft: DraftPost | null` — when set, the input form is unmounted and `PreviewPanel` is shown. `DraftPost` = `title`, `htmlBody` (preview HTML with inline hero), `emailHtmlBody` (email HTML), `heroImagePath`, `heroAttachmentName`, `heroMimeType`, `bloggerEmail`.
- Gmail status: `gmailConnected` (`null` while loading), `userId`.
- UI flags: `loading`, `connecting`, `sending`, `error`, `success`.

After a successful send, `draft` is cleared and `prompt`, `manualTitle`, `manualHtml` are reset.

## Data Flow

```mermaid
sequenceDiagram
  participant U as User (PublisherForm)
  participant G as /api/generate
  participant S as /api/send
  participant C as Composio
  U->>G: AI mode: { prompt, bloggerEmail }
  G-->>U: title, htmlBody (preview), emailHtmlBody, heroImagePath...
  Note over U: Manual mode builds the same draft client-side<br/>(heroImagePath = "")
  U->>S: { title, emailHtmlBody, bloggerEmail, heroImagePath? ... }
  S->>S: re-sanitize HTML; regenerate hero if file missing
  S->>C: isGmailConnected → files.upload(hero) → GMAIL_SEND_EMAIL
  C-->>S: { id, display_url }
  S-->>U: { success, message, messageId, gmailUrl }
```

**Two HTML variants per draft** (built by `src/lib/email-html.ts`):

- `emailHtmlBody` — content only, with `{{HERO_IMAGE}}` placeholders and embedded data-URL / Composio / Google CDN images removed. This is what is emailed.
- `htmlBody` — `emailHtmlBody` with a `<p><img src="data:...;base64,...">` hero prepended. Used only for preview.

## Database Architecture

None. No database, ORM, or persistent storage. Persistent state outside the browser:

- Gmail OAuth connections are stored by Composio, keyed by `COMPOSIO_USER_ID`.
- Hero SVG files are written to `os.tmpdir()` and never deleted by the app (ephemeral on Vercel).

## Authentication and Authorization

- **No app-level authentication or authorization.** All pages and API routes are public to anyone who can reach the deployment.
- A single Composio user ID (`COMPOSIO_USER_ID`, default `local-user`) is shared by all visitors, so every visitor acts through the same connected Gmail account and Gemini key.
- Gmail access is delegated via Composio OAuth — see [features/gmail-connection.md](features/gmail-connection.md).

## Shared Modules and Utilities

| Module | Purpose | Used by |
|---|---|---|
| `src/lib/env.ts` | Required-env checks, Composio key type check (`ck_` rejection), `getComposioUserId`, `getAppUrl`, `formatComposioError` | All server routes/services |
| `src/lib/api-client.ts` | `readApiJson` — parses JSON responses; turns HTML error pages / timeouts into readable errors | `PublisherForm` |
| `src/lib/email-html.ts` | `buildEmailHtml`, `buildPreviewHtml`, `slugifyTitle` | generate service, send route, `PublisherForm` |
| `src/lib/hero-svg.ts` | `buildHeroSvg`, `heroSvgToBase64` (client-safe) | `image-generator.ts`, `PublisherForm` |
| `src/lib/image-generator.ts` | `createHeroImage` writes SVG to temp dir (server-only) | generate service, send route |
| `src/lib/markdown.ts` | `markdownToHtml`, `htmlToMarkdown` | `HtmlContentEditor` |
| `src/lib/parse-ai-json.ts` | Parse Gemini JSON, tolerate code fences / raw control chars | `generate-post.ts` |

## External Integrations

| Service | SDK | Used for | Details |
|---|---|---|---|
| Google Gemini | `@google/generative-ai` | Structured JSON post generation with model fallback | [features/ai-post-generation.md](features/ai-post-generation.md) |
| Composio | `@composio/core` | Gmail OAuth (`session.authorize("gmail")`), connection listing, file upload, `GMAIL_SEND_EMAIL` tool | [features/gmail-connection.md](features/gmail-connection.md), [features/blogger-publishing.md](features/blogger-publishing.md) |
| Gmail → Blogger | via Composio | Blogger email posting: subject → title, HTML body → content, attachment → image | [features/blogger-publishing.md](features/blogger-publishing.md) |
| Vercel | CLI (`scripts/deploy-vercel.sh`) | Hosting; `VERCEL_URL` used as OAuth callback fallback | below |

## Configuration Management

All variables are read server-side through `src/lib/env.ts` (Gemini model in `src/lib/gemini.ts`). Template: `.env.example`. Local file: `.env.local` (all `.env*` except `.env.example` are git-ignored).

| Variable | Required | Default | Used by |
|---|---|---|---|
| `GEMINI_API_KEY` | AI mode only | — | `getGeminiApiKey` (rejects values starting with `ck_`) |
| `GEMINI_MODEL` | No | `gemini-2.5-flash` | `getGeminiModel` (primary model before fallbacks) |
| `COMPOSIO_API_KEY` | Yes | — | `getComposioApiKey` (must be a Project API key; `ck_...` consumer keys are rejected) |
| `COMPOSIO_USER_ID` | No | `local-user` | Composio user for OAuth + sending; changing it requires reconnecting Gmail |
| `NEXT_PUBLIC_APP_URL` | Recommended locally | — | OAuth callback URL (`getAppUrl`) |
| `VERCEL_URL` | Set by Vercel | — | Callback fallback `https://${VERCEL_URL}`; final fallback `http://localhost:3000` |

Other config: `next.config.ts` is empty (defaults). `pnpm-workspace.yaml` disables build scripts for `sharp` and `unrs-resolver`. `/api/generate` and `/api/send` export `maxDuration = 60` (seconds).

**Deployment** — `scripts/deploy-vercel.sh` sources `.env` and runs `npx vercel deploy --prod --yes` passing `GEMINI_API_KEY`, `GEMINI_MODEL`, `COMPOSIO_API_KEY`, `COMPOSIO_USER_ID` as `-e` values (not `NEXT_PUBLIC_APP_URL`). After deploying to a new domain, Gmail must be reconnected because the callback URL changes.

## Cross-Feature Dependencies

- **AI generation** and **manual composition** both produce the same `DraftPost` shape consumed by **publishing**.
- **Hero image** is used by AI generation (server, file + base64), manual composition (client, base64 preview only), and publishing (server regenerates when `heroImagePath` is empty or missing).
- **Publishing** requires an active **Gmail connection**; `/api/send` checks it on every call.
- **Content editor** is used only by manual composition and outputs HTML into `manualHtml`.
- `buildEmailHtml` is applied both when drafts are built and again in `/api/send`, so the server never trusts client HTML to be already stripped of images.

## Architectural Constraints

- No native binary dependencies in server code (`sharp` crashed Vercel serverless); hero images are SVG strings.
- Email bodies must not embed images; images travel only as attachments.
- Every API route returns JSON on both success and error; clients must use `readApiJson` because Vercel/Next can return HTML error pages.
- Long-running routes need `maxDuration = 60`; Gemini generation typically takes 15–40 s and can time out on Vercel plans with lower limits (per `DEV_SPEC.md`).
- Files written to `os.tmpdir()` are not guaranteed to survive between serverless invocations; `/api/send` therefore checks `fs.access(heroImagePath)` and regenerates the hero when missing.
- Composio client is configured with `fileUploadDirs: [os.tmpdir()]` and `dangerouslyAllowAutoUploadDownloadFiles: true`; hero files must live in the temp dir to be uploadable.
- Next.js 16 differs from older versions; consult `node_modules/next/dist/docs/` before using Next.js APIs.
