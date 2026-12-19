# Hero Image

## 1. Overview

Every post gets an auto-generated 1280×720 SVG "hero" image that shows the post title. The same SVG markup is used for the in-app preview (as a base64 data URL) and for the Gmail attachment that Blogger receives (as a file in the server temp directory). Users cannot upload their own image.

## 2. Business Rules

- Generated only from the title and is deterministic for a given title.
- Layout: dark blue/indigo diagonal gradient, two decorative circles, a vertical accent bar, the title in white-ish bold Arial 42 px, and a footer label "Blogger Mail Publisher".
- Title wrapping: words are packed into lines of at most 28 characters, and **only the first 3 lines are kept**; the rest is silently dropped. A single word longer than 28 characters stays on one line.
- Title text is XML-escaped (`& < > "`).
- Format is always `image/svg+xml`, extension `svg`. Attachment name is `<slugifyTitle(title)>-hero.svg`. The slug is ASCII, lowercase, diacritics removed, at most 48 characters, and falls back to `hero`.

## 4. Technical Implementation

- `src/lib/hero-svg.ts` (client-safe, no Node APIs)
  - `buildHeroSvg(title)` returns the SVG string.
  - `heroSvgToBase64(title)` encodes the SVG as UTF-8 via `TextEncoder`, then `btoa`. Used by manual mode for preview.
- `src/lib/image-generator.ts` (server-only)
  - `createHeroImage(title)` writes `hero-<Date.now()>.svg` into `os.tmpdir()` and returns `{ filePath, base64, mimeType: "image/svg+xml", extension: "svg" }`.
- `src/lib/email-html.ts`
  - `buildPreviewHtml(contentHtml, heroBase64, title, mimeType)` prepends `<p><img src="data:...">` with the title as `alt`.
  - `slugifyTitle(title)` builds the attachment name.

Call sites:

| Caller | Function | Purpose |
|---|---|---|
| `src/lib/generate-post.ts` | `createHeroImage` | AI mode: temp file + preview base64 |
| `src/components/PublisherForm.tsx` | `heroSvgToBase64` | Manual mode: preview only |
| `src/app/api/send/route.ts` | `createHeroImage` | Regenerate when `heroImagePath` is empty or the file is missing |

## 6. Dependencies and Integrations

- No image libraries. `sharp` was removed because native binaries crashed on Vercel serverless.
- The file in `os.tmpdir()` is uploaded by Composio in [blogger-publishing.md](blogger-publishing.md). The Composio client only allows uploads from that directory.

## 9. Error Handling and Edge Cases

- Temp files are never deleted by the app. They accumulate locally and are ephemeral on serverless hosts.
- Titles with very long words can overflow the 1280 px width. There is no measurement-based wrapping.
- Whether Blogger renders SVG attachments inline in the published post: **Requires verification**.

## 10. Testing

No automated tests. Manual check: preview a post with a long Vietnamese title and confirm diacritics render and the title wraps to at most 3 lines.

## 11. Source Code References

- `src/lib/hero-svg.ts`
- `src/lib/image-generator.ts`
- `src/lib/email-html.ts` (`buildPreviewHtml`, `slugifyTitle`)

## 12. Change History

- Replaced `sharp`-based PNG generation with pure SVG (Vercel compatibility).
- `buildHeroSvg` / `heroSvgToBase64` extracted to client-safe `src/lib/hero-svg.ts` for manual-mode preview.
