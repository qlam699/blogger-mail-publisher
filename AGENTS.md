# AGENTS.md — Global Rules for AI Coding Agents

These rules apply to every task in this repository. Read this file first, every time.

Documentation is part of the implementation, not an optional follow-up. A task is not done until the relevant documentation matches the code.

---

## 1. Core Principles

- Understand the existing code before changing it.
- Reuse existing implementations, utilities, and components (see [Shared utilities](docs/architecture.md#shared-modules-and-utilities)).
- Follow the existing architecture and coding conventions.
- Avoid unnecessary refactoring and changes unrelated to the task.
- Preserve existing behavior unless the task explicitly asks to change it.
- Keep code maintainable, readable, and modular.
- Keep documentation synchronized with the implementation.
- Use the documentation to minimize codebase exploration and context consumption.

## 2. Mandatory Workflow

Follow these steps in order for every coding task.

1. **Read global instructions** — this file.
2. **Read the project overview** — [docs/README.md](docs/README.md), then [docs/architecture.md](docs/architecture.md).
3. **Check the feature index** — [docs/features/README.md](docs/features/README.md). Identify which feature documents relate to the task.
4. **Read only the relevant feature documents.** Do not load every feature document unless the task genuinely spans them.
5. **Inspect the source code** listed in the "Source Code References" section of those documents. Verify that the documentation matches the code; never assume it is fully up to date. Identify impacts on other features (see "Related features" in the index).
6. **Implement** the task, respecting existing architecture, business rules, backward compatibility, security, performance, and feature dependencies.
7. **Update documentation** (see §4).
8. **Verify** (see §6) and **report** (see §7).

## 3. Project-Specific Rules

These constraints come from the actual stack and past incidents. Details live in [docs/architecture.md](docs/architecture.md#architectural-constraints).

- **Next.js 16 has breaking changes.** APIs, conventions, and file structure may differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing Next.js-specific code, and heed deprecation notices.
- **Package manager is `pnpm`** (`pnpm-lock.yaml`, `pnpm-workspace.yaml`). Use `pnpm add`, not `npm install`.
- **No native binary modules in API routes** (e.g. `sharp`). They crashed on Vercel serverless. Hero images are pure SVG strings.
- **API routes always return JSON**, including errors (`{ error: string }` with a 4xx/5xx status), via `try/catch` + `NextResponse.json`.
- **Client code reads API responses with `readApiJson`** (`src/lib/api-client.ts`), never bare `res.json()`.
- **Email HTML must not embed images** (no base64 data URLs, no Composio/Google CDN URLs). The hero image is sent only as a Gmail attachment.
- **Do not change `COMPOSIO_USER_ID` semantics.** Gmail OAuth is bound to it.
- **Environment access goes through `src/lib/env.ts`.** Add new variables there and to `.env.example`.
- **User-facing UI strings and API error messages are Vietnamese.** Code identifiers and documentation are English.
- **Client-safe vs server-only modules:** `src/lib/hero-svg.ts`, `src/lib/email-html.ts`, `src/lib/markdown.ts`, and `src/lib/api-client.ts` are imported by client components and must not use Node APIs. Modules using `fs`, `os`, `path`, or SDK secrets are server-only.
- Import with the `@/*` alias (maps to `src/*`).

## 4. Documentation Rules

### When to update

| Code change | Documentation update |
|---|---|
| New feature | Create `docs/features/<feature>.md` and register it in [docs/features/README.md](docs/features/README.md) |
| Changed business rule / validation | Feature doc → Business Rules |
| New or changed API endpoint | Feature doc → API Specification |
| Changed data shape (`src/types/post.ts`, draft state) | Feature doc → Technical Implementation / Data Models |
| Changed external integration (Gemini, Composio, Gmail) | Feature doc → Dependencies; [docs/architecture.md](docs/architecture.md) if shared |
| New / changed environment variable | Feature doc → Configuration; [docs/architecture.md](docs/architecture.md#configuration-management); `.env.example` |
| Changed security behavior | Feature doc → Permissions and Security |
| Architectural or structural change | [docs/architecture.md](docs/architecture.md) |
| Project overview / navigation change | [docs/README.md](docs/README.md) |
| Feature renamed | Rename the file, update the index and every link |
| Feature removed | Delete or update its doc, update the index and links |

Do not touch documentation for trivial internal changes that do not affect documented behavior, but confirm the existing documentation is still accurate.

### Feature document rules

- Location: `docs/features/`. File names: lowercase kebab-case, descriptive (e.g. `gmail-connection.md`).
- One document per logical feature or closely related feature group. Do not create duplicates — extend the existing document if the feature belongs there.
- Use this section order, including only sections that apply (no empty or speculative sections):
  1. Overview
  2. Business Rules
  3. User Flow
  4. Technical Implementation (components, services, APIs, models, external integrations)
  5. API Specification
  6. Dependencies and Integrations
  7. Configuration
  8. Permissions and Security
  9. Error Handling and Edge Cases
  10. Testing
  11. Source Code References
  12. Change History (concise; one line per significant change)
- Describe the final implementation, not the plan. Remove outdated statements.
- Mark genuinely unknown facts as **Not identified** or **Requires verification** instead of guessing.

### Quality standards

- English, concise, technical. Headings and bullet points over prose.
- Document actual behavior, verified against source. Do not invent features, APIs, or rules.
- Do not copy large blocks of source code.
- Use relative Markdown links between docs and project-relative paths for source files.
- Shared information lives in one place (`docs/architecture.md` or the owning feature doc); link to it instead of repeating it.

## 5. Token and Context Efficiency

- Navigation path: `AGENTS.md` → `docs/README.md` → `docs/features/README.md` → relevant feature doc(s) → relevant source files.
- `AGENTS.md` holds global rules only; `docs/README.md` the overview; `docs/architecture.md` shared architecture; feature docs hold feature-specific details only.
- Use the "Source Code References" lists to jump straight to the right files instead of searching the whole tree.

## 6. Definition of Done

Before reporting completion, verify:

- [ ] Relevant existing documentation was read before implementing.
- [ ] The implementation follows existing architecture and conventions.
- [ ] New or changed behavior is reflected in the relevant feature document(s).
- [ ] `docs/features/README.md` matches the files in `docs/features/`.
- [ ] `docs/architecture.md` / `docs/README.md` updated if structure, integrations, or configuration changed.
- [ ] All source paths and Markdown links in changed docs exist.
- [ ] No outdated or contradictory documentation remains (including `README.md` and `DEV_SPEC.md` if they describe the changed behavior).
- [ ] Validation ran: `pnpm exec tsc --noEmit` and `pnpm lint` at minimum (no automated test suite exists yet — see [docs/README.md](docs/README.md#development-commands)).

If documentation cannot be completed because information is missing, say exactly what is missing.

## 7. Final Response Requirements

End every task with a concise summary:

- **Implementation** — what was created or modified.
- **Documentation** — which Markdown files were created or updated (never claim an update that was not made).
- **Validation** — which checks or tests were run and their results.
- **Known issues** — remaining limitations or unresolved problems.

Do not claim a task is complete while mandatory implementation or documentation work remains.
