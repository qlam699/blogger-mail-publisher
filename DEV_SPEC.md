# Dev Spec — Blogger Mail Publisher

Tài liệu kỹ thuật cho developer: stack, lý do chọn công nghệ, cấu trúc code, và cách implement các flow (AI / thủ công / gửi Gmail).

---

## 1. Mục tiêu sản phẩm

Web app cho phép:

1. **Mode AI** — nhập prompt → Gemini sinh bài HTML tiếng Việt + hero → preview → gửi Gmail tới `@blogger.com`.
2. **Mode Thủ công** — nhập tiêu đề + HTML → preview local (không gọi AI) → gửi Gmail; server tự tạo hero SVG từ tiêu đề nếu thiếu file.

Blogger nhận bài qua cơ chế **Email posting** (subject = tiêu đề, body HTML = nội dung, ảnh hero = attachment).

---

## 2. Stack & vì sao chọn

| Công nghệ | Vai trò | Vì sao |
|-----------|---------|--------|
| **Next.js 16 (App Router)** | UI + API routes trên cùng repo | Deploy Vercel đơn giản; Route Handlers đủ cho generate/send/auth; `maxDuration` cho API dài (~Gemini). |
| **React 19 + TypeScript** | UI client (`PublisherForm`, `PreviewPanel`) | Type-safe draft/API payloads; `"use client"` cho form/state. |
| **Tailwind CSS v4** | Styling | Nhanh, không cần design system riêng cho tool nội bộ. |
| **Google Gemini (`@google/generative-ai`)** | Sinh title + `htmlBody` JSON | Structured output (`responseMimeType` + schema); model `gemini-2.5-flash` ổn định hơn bản “preview” hay 503. |
| **Composio (`@composio/core`)** | OAuth Gmail + `GMAIL_SEND_EMAIL` | Tránh tự host OAuth Gmail; tool sẵn; upload file → attachment. |
| **SVG hero (không `sharp`)** | Ảnh hero | `sharp` native crash trên Vercel Linux serverless → `/api/generate` trả HTML 500. SVG thuần + `fs` tmp đủ đính kèm. |
| **Vercel** | Hosting | Git deploy; env Preview/Production; serverless phù hợp workload ngắn. |

### Không dùng / tránh

- **`sharp` / native image libs** trên serverless — đã từng gây crash.
- **Consumer key Composio `ck_...`** — chỉ cho MCP/Cursor; app cần **Project API key**.
- **Nhúng URL ảnh Composio vào HTML email** — Blogger/Gmail không ổn định; ảnh chỉ gửi **attachment**.

---

## 3. Cấu trúc thư mục

```
src/
├── app/
│   ├── api/
│   │   ├── auth/connect/route.ts   # POST → redirectUrl OAuth Gmail
│   │   ├── auth/status/route.ts    # GET  → gmailConnected + userId
│   │   ├── generate/route.ts       # POST → AI bài + hero (mode AI)
│   │   └── send/route.ts           # POST → gửi Gmail (+ auto hero nếu thiếu)
│   ├── layout.tsx
│   ├── page.tsx                    # mount PublisherForm
│   └── globals.css
├── components/
│   ├── PublisherForm.tsx           # mode AI | Thủ công, draft, send
│   ├── HtmlContentEditor.tsx       # Visual ↔ Markdown ↔ HTML cho mode thủ công
│   └── PreviewPanel.tsx            # preview + nút gửi
├── lib/
│   ├── env.ts                      # required env + app URL
│   ├── gemini.ts                   # model candidates, retry, format lỗi
│   ├── generate-post.ts            # orchestrate Gemini → parse → hero
│   ├── parse-ai-json.ts            # sanitize control chars trong JSON AI
│   ├── hero-svg.ts                 # buildHeroSvg + base64 (client-safe)
│   ├── image-generator.ts          # ghi SVG ra os.tmpdir() (server)
│   ├── email-html.ts               # email vs preview HTML
│   ├── markdown.ts                 # Markdown ↔ HTML (marked / turndown)
│   ├── composio.ts                 # client, connect, send email
│   └── api-client.ts               # parse JSON an toàn (không crash khi HTML 500)
└── types/post.ts                   # GenerateRequest, SendRequest, GeneratedPost
```

Path alias: `@/*` → `./src/*` (`tsconfig.json`).

---

## 4. Biến môi trường

| Biến | Bắt buộc | Mô tả |
|------|----------|--------|
| `GEMINI_API_KEY` | Có (mode AI) | Key `AIza...` |
| `GEMINI_MODEL` | Không | Mặc định `gemini-2.5-flash`; có fallback trong `gemini.ts` |
| `COMPOSIO_API_KEY` | Có | Project API key (không `ck_`) |
| `COMPOSIO_USER_ID` | Không | Mặc định `local-user`; **giữ cố định** sau khi OAuth |
| `NEXT_PUBLIC_APP_URL` | Local khuyến nghị | OAuth callback; trên Vercel có thể bỏ — dùng `VERCEL_URL` |

Validation tập trung ở `src/lib/env.ts` (throw message rõ nếu thiếu / nhầm loại key).

---

## 5. Data model

```ts
// types/post.ts (rút gọn)

GeneratedPost {
  title, htmlBody,          // preview: có data-URL hero
  emailHtmlBody,            // gửi mail: không nhúng ảnh
  heroImageBase64, heroImagePath, heroAttachmentName, heroMimeType
}

GenerateRequest { prompt, bloggerEmail }

SendRequest {
  title, emailHtmlBody, bloggerEmail,
  heroImagePath?, heroAttachmentName?, heroMimeType?  // optional → server tạo SVG
}
```

**Tách `htmlBody` / `emailHtmlBody`:** preview cần thấy ảnh; email chỉ attachment — tránh URL ngoài / base64 khổng lồ trong body Blogger.

---

## 6. Flow nghiệp vụ

### 6.1 Auth Gmail

```
UI → POST /api/auth/connect → composio.create(userId).authorize("gmail", { callbackUrl })
   → mở redirectUrl → user OAuth
UI → GET /api/auth/status → connectedAccounts.list(gmail) → ACTIVE?
```

`callbackUrl` = `getAppUrl()` (`NEXT_PUBLIC_APP_URL` hoặc `https://${VERCEL_URL}`).

### 6.2 Mode AI

```
PublisherForm (mode=ai)
  → POST /api/generate { prompt, bloggerEmail }
  → generateBlogPost(prompt)
       → Gemini JSON { title, htmlBody } (+ schema + parse-ai-json)
       → createHeroImage(title)  // SVG → /tmp
       → buildEmailHtml / buildPreviewHtml
  → setDraft(...)
  → PreviewPanel → POST /api/send { title, emailHtmlBody, bloggerEmail, heroImagePath, ... }
```

`/api/generate` và `/api/send` set `export const maxDuration = 60`.

### 6.3 Mode Thủ công

```
PublisherForm (mode=manual)
  → user nhập title + nội dung qua HtmlContentEditor (Visual ↔ Markdown ↔ HTML)
  → client: buildEmailHtml(html)
           heroSvgToBase64(title) + buildPreviewHtml → setDraft (heroImagePath = "")
  → PreviewPanel → POST /api/send { title, emailHtmlBody, bloggerEmail }
                  // không gửi heroImagePath
  → /api/send: thiếu/hết file → createHeroImage(title) rồi sendBlogEmail
```

**`HtmlContentEditor`** (`src/components/HtmlContentEditor.tsx`): một nguồn HTML (`manualHtml`); tab **Visual** (`contentEditable` + toolbar Bold/Italic/H2/UL/OL/Quote/Link), tab **Markdown** (textarea, `marked` → HTML; vào tab thì HTML → Markdown bằng `turndown`, xem `src/lib/markdown.ts`) và tab **HTML** (textarea) đồng bộ khi đổi tab. Không dùng TipTap/Quill — bundle nhẹ, đủ fragment Blogger. Strip `<script>` tối thiểu khi paste/emit.

**Không gọi** `/api/generate` / Gemini.

### 6.4 Gửi Gmail (chung)

```
sendBlogEmail:
  1. composio.files.upload({ file: heroImagePath, toolSlug: GMAIL_SEND_EMAIL })
  2. tools.execute("GMAIL_SEND_EMAIL", {
       recipient_email: bloggerEmail,
       subject: title,
       body: emailHtmlBody,
       is_html: true,
       attachment: { name, mimetype, s3key }
     })
  3. kiểm tra result.successful
```

Client Composio cấu hình `dangerouslyAllowAutoUploadDownloadFiles` + `fileUploadDirs: [os.tmpdir()]`.

---

## 7. Module quan trọng — cách code

### `hero-svg.ts` + `image-generator.ts`

- `buildHeroSvg(title)` — pure string, dùng chung client + server.
- `heroSvgToBase64` — `TextEncoder` + `btoa` (không `fs`, không `Buffer` trong path client).
- `createHeroImage` — chỉ server: ghi `.svg` vào `os.tmpdir()`, trả `filePath` + `mimeType: image/svg+xml`.

### `email-html.ts`

- `buildEmailHtml` — bỏ `{{HERO_IMAGE}}`, strip img data-URL / URL Composio.
- `buildPreviewHtml` — chèn `<img src="data:{mime};base64,...">` phía trên nội dung.
- `slugifyTitle` — tên file attachment.

### `generate-post.ts` + `gemini.ts` + `parse-ai-json.ts`

- System prompt ép JSON `title` + `htmlBody` (fragment, placeholder `{{HERO_IMAGE}}`).
- `responseSchema` Object + retry / fallback model khi 429/503.
- `sanitizeJsonControlChars` — Gemini đôi khi nhét newline thô trong string JSON.

### `api-client.ts` (`readApiJson`)

Khi serverless crash (HTML `__next_error__`), `res.json()` vỡ. Helper đọc `text` + content-type → message lỗi rõ cho UI.

### `PublisherForm.tsx`

- State `mode: "ai" | "manual"`.
- Draft local → `PreviewPanel`.
- Send: nếu có `heroImagePath` thì gửi kèm; manual bỏ path để server tự tạo.

---

## 8. API contract (tóm tắt)

| Method | Path | Body | Success |
|--------|------|------|---------|
| POST | `/api/auth/connect` | — | `{ connectUrl }` |
| GET | `/api/auth/status` | — | `{ gmailConnected, userId }` |
| POST | `/api/generate` | `{ prompt, bloggerEmail }` | draft fields + hero paths |
| POST | `/api/send` | `SendRequest` | `{ success, message, messageId?, gmailUrl? }` |

Lỗi: JSON `{ error: string }` với status 4xx/5xx. UI luôn parse qua `readApiJson`.

Validate email: `/^[^\s@]+@blogger\.com$/i`.

---

## 9. Quyết định thiết kế đã chốt

| Chủ đề | Quyết định | Lý do |
|--------|------------|--------|
| Nội dung thủ công | Title + **HTML fragment** qua dual editor Visual/HTML | Khớp output AI / Blogger; đổi view bất kỳ lúc nào. |
| Hero thủ công | **Auto SVG từ title** lúc send | Không upload; cùng pipeline AI. |
| Preview thủ công | Client `buildHeroSvg` | Khớp ảnh sẽ đính kèm; không cần round-trip generate. |
| Ảnh trong email | Attachment only | Ổn định hơn URL CDN tạm. |
| Hero format | SVG | Portable trên Vercel; không native binary. |

---

## 10. Deploy & vận hành

- Production branch có thể là `master` hoặc `main` — kiểm tra Vercel Git settings.
- Env phải gắn đúng scope (**Production** / **Preview**); sau khi thêm env cần **Redeploy**.
- Sau đổi domain: kết nối lại Gmail (callback URL).
- `/api/generate` ~15–40s — timeout Hobby có thể xảy ra; Pro + `maxDuration: 60` an toàn hơn.

---

## 11. Checklist khi thêm tính năng

1. Không import native image libs vào API routes serverless.
2. Mọi response API lỗi phải là JSON (try/catch + `NextResponse.json`).
3. Client fetch dùng `readApiJson`, không `res.json()` trần.
4. Email body không nhúng URL Composio / base64 lớn.
5. `COMPOSIO_USER_ID` không đổi tùy tiện.
6. Đọc guide Next trong `node_modules/next/dist/docs/` trước khi dùng API mới (project dùng Next 16, có breaking changes).

---

## 12. Liên quan

- Hướng dẫn user/setup: [README.md](./README.md)
- Quy tắc cho AI agent: [AGENTS.md](./AGENTS.md)
- Tài liệu kỹ thuật chính (English, ưu tiên khi khác biệt): [docs/README.md](./docs/README.md)
