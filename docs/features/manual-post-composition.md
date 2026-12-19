# Manual Post Composition

## 1. Overview

Manual mode of the publisher ("Thủ công"). The user writes a title and content in the [content editor](content-editor.md). The draft is built entirely on the client, with no AI call and no server round-trip before preview. It is then [previewed and published](blogger-publishing.md) the same way as an AI draft.

## 2. Business Rules

- Title is required (trimmed). Error: "Vui lòng nhập tiêu đề."
- Content HTML is required (trimmed). Error: "Vui lòng nhập nội dung HTML."
- Content is an HTML fragment (no `html`/`head`/`body` needed). The editor can produce it from Visual, Markdown, or raw HTML input.
- `emailHtmlBody = buildEmailHtml(html)`. If this is empty, the error is "Nội dung HTML không hợp lệ sau khi làm sạch."
- The hero is generated from the title. The client renders it for preview only; the draft has `heroImagePath = ""` so `/api/send` creates the real attachment file.
- The attachment name is `<slugifyTitle(title)>-hero.svg`.

## 3. User Flow

1. Click "Thủ công", which clears any draft, error, or success banner but keeps field values.
2. Enter the title, write content (Visual / Markdown / HTML tabs), and enter the Blogger email.
3. Click "Xem preview". The draft is built and `PreviewPanel` appears.
4. "Sửa lại" returns to the form with title, content, and email preserved. These values live in `PublisherForm` state.
5. After a successful send, title and content are cleared.

## 4. Technical Implementation

- `handleManualPreview` in `src/components/PublisherForm.tsx`:
  1. Validate title/content.
  2. `buildEmailHtml(rawHtml)` (`src/lib/email-html.ts`).
  3. `heroSvgToBase64(title)` (`src/lib/hero-svg.ts`), then `buildPreviewHtml(emailHtmlBody, heroBase64, title, "image/svg+xml")`.
  4. `setDraft({ title, htmlBody, emailHtmlBody, heroImagePath: "", heroAttachmentName, heroMimeType: "image/svg+xml", bloggerEmail })`.
- State: `manualTitle`, `manualHtml` (HTML string bound to `HtmlContentEditor` `value` / `onChange`).

## 5. API Specification

None of its own. Uses `POST /api/send` (see [blogger-publishing.md](blogger-publishing.md)) without hero fields.

## 6. Dependencies and Integrations

- [content-editor.md](content-editor.md) — content input.
- [hero-image.md](hero-image.md) — client-side preview hero.
- [blogger-publishing.md](blogger-publishing.md) — preview and send; the server regenerates the hero.

## 7. Configuration

None. Gemini is not used, so `GEMINI_API_KEY` is not needed for this mode.

## 8. Permissions and Security

- User-authored HTML is only stripped of `<script>` blocks by the editor (plus `on*` handlers and `javascript:` URLs when written as Markdown). It is then rendered in the app origin via `dangerouslySetInnerHTML` in the preview.
- The Blogger email field is validated only by `type="email"` on the client. The `@blogger.com` check happens in `/api/send`.

## 9. Error Handling and Edge Cases

- Content such as `<br>` or `<p></p>` passes the non-empty check because the check is on raw HTML, not visible text.
- `buildEmailHtml` removes `<img>` tags whose URL contains `composio`, `googleusercontent`, or `backend.composio`. It also removes `<p>`-wrapped data-URL images. Manually inserted images hosted on Google/Blogger CDNs are therefore dropped from the email.
- Titles longer than about 3 wrapped lines are truncated in the hero image (see [hero-image.md](hero-image.md)).

## 10. Testing

No automated tests. Manual check: manual mode, empty title/content errors, then a valid post. Confirm the preview shows the hero and content, then send.

## 11. Source Code References

- `src/components/PublisherForm.tsx` (`handleManualPreview`, manual form)
- `src/components/HtmlContentEditor.tsx`
- `src/lib/email-html.ts`
- `src/lib/hero-svg.ts`

## 12. Change History

- Added manual mode (title + HTML textarea) with client-side preview and server-side hero generation on send.
- HTML textarea replaced by `HtmlContentEditor` (Visual ↔ HTML), later extended with Markdown.
