# Blogger Mail Publisher — Project Overview

Primary entry point for understanding the project. Global agent rules: [../AGENTS.md](../AGENTS.md).

## Purpose

A single-page web tool that publishes posts to a Blogger blog through Blogger's **email posting** feature. The user either:

- generates a Vietnamese blog post with **Google Gemini** from a prompt (AI mode), or
- writes the title and content manually in a Visual / Markdown / HTML editor (manual mode),

then previews it and sends it from their **Gmail** account (connected through **Composio** OAuth) to the blog's secret `...@blogger.com` address. Email subject becomes the post title, the HTML body becomes the post content, and an auto-generated SVG hero image is attached.

There is no database, no user accounts, and no app-level authentication — it is a single-tenant tool (see [architecture.md](architecture.md#authentication-and-authorization)).

## Technology Stack

| Area | Technology |
|---|---|
| Framework | Next.js 16.2 (App Router, Route Handlers, Turbopack dev) |
| UI | React 19.2, TypeScript 5 (strict), Tailwind CSS v4 (`@tailwindcss/postcss`) |
| AI | Google Gemini via `@google/generative-ai` (default model `gemini-2.5-flash`) |
| Email / OAuth | Composio via `@composio/core` (Gmail toolkit, `GMAIL_SEND_EMAIL` tool) |
| Markdown | `marked` (Markdown → HTML), `turndown` (HTML → Markdown) |
| Hosting | Vercel (serverless); local `next dev` |
| Package manager | pnpm (`pnpm-lock.yaml`; a legacy `package-lock.json` also exists and is not kept in sync) |
| Lint | ESLint 9 with `eslint-config-next` (core-web-vitals + typescript) |
| Tests | None (no test framework configured) |

## Project Structure

```
src/
├── app/
│   ├── page.tsx, layout.tsx, globals.css   # single page mounting PublisherForm
│   └── api/
│       ├── auth/connect/route.ts           # POST: Gmail OAuth link
│       ├── auth/status/route.ts            # GET: Gmail connection status
│       ├── generate/route.ts               # POST: AI post + hero
│       └── send/route.ts                   # POST: send email to Blogger
├── components/
│   ├── PublisherForm.tsx                   # main client UI / state orchestrator
│   ├── HtmlContentEditor.tsx               # Visual / Markdown / HTML editor
│   └── PreviewPanel.tsx                    # draft preview + send button
├── lib/                                    # services and shared utilities
└── types/post.ts                           # shared request/response types
scripts/deploy-vercel.sh                    # Vercel production deploy helper
```

## Major Capabilities

- Gmail connection via Composio OAuth → [features/gmail-connection.md](features/gmail-connection.md)
- AI post generation with Gemini → [features/ai-post-generation.md](features/ai-post-generation.md)
- Manual post composition → [features/manual-post-composition.md](features/manual-post-composition.md)
- Visual / Markdown / HTML content editor → [features/content-editor.md](features/content-editor.md)
- SVG hero image generation → [features/hero-image.md](features/hero-image.md)
- Preview and publishing to Blogger by email → [features/blogger-publishing.md](features/blogger-publishing.md)

Full index with related features: [features/README.md](features/README.md).

## Documentation Map

| Document | Contents |
|---|---|
| [../AGENTS.md](../AGENTS.md) | Global rules and workflow for AI agents |
| [architecture.md](architecture.md) | Components, layers, data flow, integrations, configuration, constraints |
| [features/README.md](features/README.md) | Feature index |
| [../README.md](../README.md) | End-user setup guide (Vietnamese) |
| [../DEV_SPEC.md](../DEV_SPEC.md) | Original developer spec and design rationale (Vietnamese); `docs/` is authoritative when they differ |

## Development Commands

| Command | Purpose |
|---|---|
| `pnpm dev` | Local dev server at http://localhost:3000 |
| `pnpm build` / `pnpm start` | Production build / run |
| `pnpm lint` | ESLint (currently reports one pre-existing `react-hooks/set-state-in-effect` error in `src/components/PublisherForm.tsx`) |
| `pnpm exec tsc --noEmit` | Type check |
| `bash scripts/deploy-vercel.sh` | Deploy to Vercel production using keys from `.env` |

Setup: copy `.env.example` to `.env.local` and fill in keys (see [architecture.md](architecture.md#configuration-management)).

## Development Conventions

- Client components are marked `"use client"`; all interactive UI lives in `src/components/`.
- Business logic and external SDK calls live in `src/lib/`; route handlers stay thin (validate → call lib → `NextResponse.json`).
- API errors: JSON `{ error }` with Vietnamese messages; clients parse with `readApiJson`.
- UI text is Vietnamese; code and docs are English.
- Styling: Tailwind utility classes inline; `zinc` palette with `dark:` variants; blue primary buttons.
- No global state library: state is local React state in `PublisherForm`.
