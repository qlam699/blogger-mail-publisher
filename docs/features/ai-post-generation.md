# AI Post Generation

## 1. Overview

AI mode of the publisher. The user enters a prompt; the server asks Google Gemini for a Vietnamese blog post as structured JSON (`title`, `htmlBody`), creates a [hero image](hero-image.md), and returns a draft for [preview and publishing](blogger-publishing.md).

## 2. Business Rules

- Prompt is required and must be at least 10 characters after trimming (server-side check).
- `bloggerEmail` must match `/^[^\s@]+@blogger\.com$/i` (checked here and again on send).
- Generated posts are in Vietnamese. The system prompt (`SYSTEM_PROMPT` in `src/lib/generate-post.ts`) requires:
  - `title` at most 120 characters;
  - `htmlBody` as an HTML fragment (no `html`/`head`/`body`) with an intro, 3–6 `h2` sections, lists, `blockquote` tips, `pre/code` when useful;
  - a `{{HERO_IMAGE}}` placeholder after the intro and no `img` tags or image URLs;
  - light inline styles (Arial, line-height 1.7, color `#1f2937`); no `script`, `iframe`, or `form`.
- The `{{HERO_IMAGE}}` placeholder is **removed** by `buildEmailHtml`; its position is not used. The preview shows the hero above the content, and the email carries it as an attachment.
- AI drafts cannot be edited in the UI; the user can only go back and regenerate.

## 3. User Flow

1. Mode "AI" (default) → enter prompt and Blogger email → "Tạo bài viết & Xem preview".
2. Button shows "Đang tạo bài + ảnh..." while `POST /api/generate` runs.
3. On success the form is replaced by `PreviewPanel` with the draft. On failure, an error banner is shown.

## 4. Technical Implementation

- `src/app/api/generate/route.ts` — validates input, calls `generateBlogPost(prompt)`, returns the draft. `maxDuration = 60`.
- `src/lib/generate-post.ts`
  - `generateWithModel(model, prompt)` — `GoogleGenerativeAI(...).getGenerativeModel({ model, systemInstruction, generationConfig: { temperature: 0.7, responseMimeType: "application/json", responseSchema } })`; user message is `"Viết bài blog theo yêu cầu sau:\n\n" + prompt`. Empty text → error.
  - `generateRawContent` — iterates model candidates; each wrapped in `withGeminiRetry`; moves to the next model only when `shouldTryNextModel(error)`.
  - `generateBlogPost` — maps generation errors through `formatGeminiError`, parses JSON, validates non-empty `title`/`htmlBody`, calls `createHeroImage(title)`, builds `emailHtmlBody = buildEmailHtml(htmlBody)` and preview `htmlBody = buildPreviewHtml(...)`, names the attachment `<slug>-hero.svg`.
- `src/lib/gemini.ts`
  - Candidates: `GEMINI_MODEL` (default `gemini-2.5-flash`), then `gemini-2.5-flash`, `gemini-2.5-flash-lite`, `gemini-2.0-flash`, `gemini-2.0-flash-lite`, `gemini-flash-latest` (deduplicated).
  - `withGeminiRetry(fn, retries = 2)` — up to 3 attempts per model for retryable errors (503/429/"high demand"/"overloaded"/`UNAVAILABLE`/"Resource exhausted"), sleeping 1 s then 2 s.
  - `shouldTryNextModel` — retryable, quota (429/"quota"/`RESOURCE_EXHAUSTED`), or model-not-found (404 + `models/`).
  - `formatGeminiError` — Vietnamese messages for quota, overload, and unavailable model.
- `src/lib/parse-ai-json.ts` — `parseBlogPostJson` strips Markdown code fences, tries `JSON.parse`, then retries after `sanitizeJsonControlChars` (escapes raw newlines/tabs/control chars inside strings).
- Client: `handleGenerate` in `src/components/PublisherForm.tsx` builds `DraftPost` from the response (defaults: `heroAttachmentName` `hero.svg`, `heroMimeType` `image/svg+xml`).

## 5. API Specification

### `POST /api/generate`

Request (`GenerateRequest`): `{ prompt: string, bloggerEmail: string }`

200:

```json
{
  "title": "string",
  "htmlBody": "preview HTML with data-URL hero",
  "emailHtmlBody": "HTML without images",
  "heroImageBase64": "string (unused by the client)",
  "heroImagePath": "absolute temp-file path on the server",
  "heroAttachmentName": "<slug>-hero.svg",
  "heroMimeType": "image/svg+xml",
  "bloggerEmail": "string"
}
```

Errors (`{ error }`):

- 400 — "Prompt phải có ít nhất 10 ký tự." / "Email Blogger không hợp lệ (phải kết thúc bằng @blogger.com)."
- 500 — Gemini errors (formatted), JSON parse failure ("Không parse được JSON từ AI: ..."), invalid AI data ("AI trả về dữ liệu không hợp lệ."), missing `GEMINI_API_KEY`, or malformed request JSON. Errors are logged with `console.error("[api/generate]", ...)`.

## 6. Dependencies and Integrations

- Google Gemini (`@google/generative-ai`).
- [hero-image.md](hero-image.md) — `createHeroImage`.
- `src/lib/email-html.ts` — email/preview HTML split (see [blogger-publishing.md](blogger-publishing.md)).
- Output consumed by [blogger-publishing.md](blogger-publishing.md).

## 7. Configuration

`GEMINI_API_KEY` (required for this feature; values starting with `ck_` are rejected), `GEMINI_MODEL` (optional). See [architecture.md](../architecture.md#configuration-management).

## 8. Permissions and Security

- Endpoint is unauthenticated; anyone reaching the app can consume the Gemini quota.
- AI HTML is not sanitized beyond `buildEmailHtml` (image stripping) and is rendered in the preview with `dangerouslySetInnerHTML`. Script-free output relies on the system prompt.
- `heroImagePath` (a server temp path) is exposed to the client and sent back on publish.

## 9. Error Handling and Edge Cases

- Overload/quota on all candidate models → one formatted Vietnamese error.
- Non-retryable errors on the first model (e.g. invalid key) stop immediately without trying fallbacks.
- Generation usually takes 15–40 s (per `DEV_SPEC.md`); on Vercel plans without 60 s functions the request can time out. `readApiJson` reports timeouts as "Request hết thời gian (timeout)...".
- On serverless, the temp hero file may be gone by send time; `/api/send` regenerates it.

## 10. Testing

No automated tests. Manual check: AI mode with a prompt of at least 10 characters. Confirm the preview shows the title, hero, and structured content. Also test a prompt shorter than 10 characters and a non-`@blogger.com` address to check the 400 errors.

## 11. Source Code References

- `src/app/api/generate/route.ts`
- `src/lib/generate-post.ts`
- `src/lib/gemini.ts`
- `src/lib/parse-ai-json.ts`
- `src/lib/email-html.ts`
- `src/types/post.ts` (`GenerateRequest`, `GeneratedPost`)
- `src/components/PublisherForm.tsx` (`handleGenerate`, AI form)

## 12. Change History

- Initial implementation with Gemini structured output and model fallback.
- Hero switched from `sharp`-rendered PNG to SVG (Vercel crash fix).
