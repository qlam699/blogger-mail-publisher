# Preview and Blogger Publishing

## 1. Overview

Shows the draft produced by [AI generation](ai-post-generation.md) or [manual composition](manual-post-composition.md) and sends it to Blogger. Sending works by emailing the post from the connected Gmail account (via Composio's `GMAIL_SEND_EMAIL` tool) to the blog's secret email-posting address. Blogger publishes the email as a post:

- the subject becomes the post title;
- the HTML body becomes the post content;
- the hero SVG is sent as an attachment.

## 2. Business Rules

- Required: non-empty `title` and non-empty `emailHtmlBody` after server-side `buildEmailHtml`. Error: "Thiếu tiêu đề hoặc nội dung bài viết."
- `bloggerEmail` must match `/^[^\s@]+@blogger\.com$/i`. Error: "Email Blogger không hợp lệ."
- Gmail must be connected for the configured Composio user (see [gmail-connection.md](gmail-connection.md)). Otherwise the route returns 403.
- The email body never embeds images. `buildEmailHtml` removes:
  - `{{HERO_IMAGE}}` placeholders;
  - `<p>`-wrapped `<img>` tags with `data:image/...` sources;
  - `<img>` tags whose `http(s)` URL contains `composio`, `googleusercontent`, or `backend.composio`.
- Hero attachment handling:
  - If `heroImagePath` is provided and the file exists, it is used. The name defaults to `<slug>-hero.svg`.
  - Otherwise a new hero is generated from the title (manual mode always takes this path).
  - The MIME type defaults to `image/svg+xml`.
- The email is always sent as HTML (`is_html: true`).

## 3. User Flow

1. With a draft set, `PreviewPanel` shows:
   - the title, the recipient address, and a note that the hero is sent as an attachment;
   - the rendered `htmlBody` (hero plus content).
2. "Sửa lại" clears the draft and returns to the input form with its values intact.
3. "Gửi lên Blogger" calls `handleSend` → `POST /api/send`. The button shows "Đang gửi..." and both buttons are disabled.
4. On success:
   - a green banner shows the server message plus the Gmail link (`gmailUrl`) when present;
   - the draft, prompt, manual title, and manual content are cleared.
5. On failure: a red error banner is shown and the draft stays.

## 4. Technical Implementation

- `src/components/PreviewPanel.tsx`: presentational. Renders `htmlBody` with `dangerouslySetInnerHTML` inside a `prose` container. The `prose` classes only receive the custom rules in `src/app/globals.css`; no Tailwind Typography plugin is installed.
- `src/components/PublisherForm.tsx` → `handleSend`:
  - posts `title`, `emailHtmlBody`, and `bloggerEmail`;
  - adds `heroImagePath`, `heroAttachmentName`, and `heroMimeType` only when `draft.heroImagePath` is non-empty.
- `src/app/api/send/route.ts` (`maxDuration = 60`), in order:
  1. Parse the body and re-run `buildEmailHtml`.
  2. Validate the title, content, and email.
  3. Check the hero file with `fs.access`, or regenerate it with `createHeroImage`.
  4. Check `isGmailConnected`.
  5. Call `sendBlogEmail`.
- `src/lib/composio.ts` → `sendBlogEmail`:
  1. `composio.files.upload({ file: heroImagePath, toolSlug: "GMAIL_SEND_EMAIL", toolkitSlug: "gmail" })` returns an `s3key`.
  2. `composio.tools.execute("GMAIL_SEND_EMAIL", { userId, arguments: { recipient_email, subject, body, is_html: true, attachment: { name, mimetype, s3key } }, dangerouslySkipVersionCheck: true })`.
  3. If `result.successful` is false, throw `result.error` or a default Vietnamese message.
  4. Return `{ messageId: data.id, displayUrl: data.display_url, logId }`.

## 5. API Specification

### `POST /api/send`

Request (`SendRequest` in `src/types/post.ts`):

```json
{
  "title": "string",
  "emailHtmlBody": "string",
  "bloggerEmail": "name.secret@blogger.com",
  "heroImagePath": "optional server temp path",
  "heroAttachmentName": "optional",
  "heroMimeType": "optional, default image/svg+xml"
}
```

200:

```json
{ "success": true, "message": "Đã gửi email tới Blogger (...)", "messageId": "string?", "gmailUrl": "string?" }
```

Errors (`{ error }`):

- 400 — missing title/content, or invalid Blogger email.
- 403 — Gmail not connected.
- 500 — any other failure (Composio upload or send, invalid key, malformed JSON), formatted by `formatComposioError`.

## 6. Dependencies and Integrations

- Composio `GMAIL_SEND_EMAIL` tool and file upload. The client is configured with `fileUploadDirs: [os.tmpdir()]` and `dangerouslyAllowAutoUploadDownloadFiles: true`.
- Blogger email posting must be enabled and must accept mail from the connected Gmail address (Blogger → Settings → Email).
- [gmail-connection.md](gmail-connection.md): connection check.
- [hero-image.md](hero-image.md): attachment creation.

## 7. Configuration

`COMPOSIO_API_KEY`, `COMPOSIO_USER_ID`. See [architecture.md](../architecture.md#configuration-management).

## 8. Permissions and Security

- The endpoint is unauthenticated. Anyone who can reach the app can send email from the connected Gmail account to any `@blogger.com` address.
- `heroImagePath` is accepted from the client, checked only with `fs.access`, and then uploaded. Composio's `fileUploadDirs` restriction to `os.tmpdir()` is the only guard against arbitrary file paths. The effectiveness of that restriction is **Requires verification**.
- The Blogger secret email address is effectively a publishing credential. `PublisherForm` hard-codes a default value for `bloggerEmail` in source code.
- Preview HTML is rendered unsanitized in the app origin (see [content-editor.md](content-editor.md#8-permissions-and-security)).

## 9. Error Handling and Edge Cases

- On serverless hosts the AI-generated temp hero may not exist in the send invocation. It is silently regenerated (same title gives the same image).
- A hero file is created before the Gmail-connected check, so failed sends still leave temp files.
- Blogger typically publishes a few minutes after the email is received. The app does not confirm publication.
- Images hosted on Google or Blogger CDNs (`googleusercontent`) inside content are removed from the email body.
- The server response `messageId` is not shown in the UI. Only `message` and `gmailUrl` are shown.

## 10. Testing

No automated tests. Manual end-to-end check: connect Gmail, create a draft, send it, then confirm the Gmail sent item and the resulting Blogger post.

## 11. Source Code References

- `src/app/api/send/route.ts`
- `src/lib/composio.ts` (`sendBlogEmail`, `getComposio`)
- `src/lib/email-html.ts` (`buildEmailHtml`)
- `src/components/PreviewPanel.tsx`
- `src/components/PublisherForm.tsx` (`handleSend`)
- `src/types/post.ts` (`SendRequest`)
- `src/app/globals.css` (`.prose` rules)

## 12. Change History

- Initial Gmail send via Composio. The hero was a PNG attachment, and the email body was stripped of embedded images.
- Hero attachment switched to SVG with a configurable MIME type (`sharp` removal).
- Server regenerates the hero when no path is given or the file is missing. Previously this returned 400. Added for manual mode.
