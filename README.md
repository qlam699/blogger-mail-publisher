# Blogger Mail Publisher

Web app local: nhập prompt + email Blogger → AI viết bài kèm ảnh → **preview** → gửi qua Gmail (Composio) lên Blogger.

## Tính năng

- Ô nhập **prompt** (yêu cầu bài viết)
- Ô nhập **email Blogger** (`xxx@blogger.com`)
- AI (Google Gemini) sinh bài HTML tiếng Việt + ảnh hero tự động
- **Preview** đầy đủ trước khi gửi
- Gửi email qua **Composio + Gmail** (giống flow đăng Blogger bằng email)
- Kết nối Gmail OAuth ngay trong app

## Yêu cầu

- Node.js 18+
- [Google Gemini API key](https://aistudio.google.com/apikey)
- [Composio API key](https://platform.composio.dev)
- Email Blogger đã cấu hình tại **Blogger → Settings → Email**

## Cài đặt

```bash
cd C:/Users/lamthieu/Projects/blogger-mail-publisher
cp .env.example .env.local
# Sửa .env.local với API keys của bạn
npm install
npm run dev
```

Mở http://localhost:3000

## Cách dùng

1. **Kết nối Gmail** — bấm "Kết nối Gmail", hoàn tất OAuth Composio, rồi "Kiểm tra lại"
2. Nhập **prompt** và **email Blogger**
3. Bấm **Tạo bài viết & Xem preview**
4. Kiểm tra nội dung + ảnh trong preview
5. Bấm **Gửi lên Blogger** — Blogger sẽ đăng bài sau vài phút

## Lưu ý API keys

### Composio — 2 loại key khác nhau

| Loại | Prefix | Dùng cho |
|------|--------|----------|
| **Project API key** | không phải `ck_` | Web app này (`@composio/core`) |
| **Consumer key** | `ck_...` | Cursor MCP / connect.composio.dev |

Nếu gặp lỗi `401 Invalid API key: ck_**...` → bạn đang dán nhầm Consumer key.

**Cách lấy đúng key:**
1. Vào https://app.composio.dev
2. **Settings → Project Settings → API Keys**
3. Copy **Project API key** vào `COMPOSIO_API_KEY` trong `.env.local`

### Gemini

Lấy tại https://aistudio.google.com/apikey — key thường bắt đầu `AIza...`

Model khuyến nghị: `gemini-2.5-flash`. Tránh `gemini-1.5-flash` (đã ngừng) và `gemini-3.5-flash` (hay quá tải).

App tự fallback sang model dự phòng khi Gemini quá tải tạm thời.

## Lưu ý vận hành

- Gmail gửi phải được phép trong Blogger Email posting settings
- `COMPOSIO_USER_ID` phải giữ cố định — nếu đổi ID phải kết nối Gmail lại
- Ảnh hero được tạo tự động và đính kèm email
- Subject email = tiêu đề bài trên Blogger

## Cấu trúc

```
src/
├── app/
│   ├── api/
│   │   ├── auth/connect/   # OAuth Gmail
│   │   ├── auth/status/    # Kiểm tra kết nối
│   │   ├── generate/       # Tạo bài + preview
│   │   └── send/           # Gửi email Blogger
│   └── page.tsx
├── components/
│   ├── PublisherForm.tsx
│   └── PreviewPanel.tsx
└── lib/
    ├── composio.ts
    ├── generate-post.ts
    └── image-generator.ts
```

## Scripts

| Lệnh | Mô tả |
|------|--------|
| `npm run dev` | Chạy local (port 3000) |
| `npm run build` | Build production |
| `npm run start` | Chạy production |

## Deploy lên Vercel

1. Đăng nhập Vercel CLI (một lần):

```bash
npx vercel login
```

2. Deploy production (đọc biến môi trường từ `.env`):

```bash
bash scripts/deploy-vercel.sh
```

Hoặc thủ công:

```bash
npx vercel deploy --prod --yes \
  -e GEMINI_API_KEY=... \
  -e COMPOSIO_API_KEY=... \
  -e COMPOSIO_USER_ID=qlam-user \
  -e GEMINI_MODEL=gemini-2.5-flash
```

3. Sau deploy, mở app tại URL Vercel → **Kết nối Gmail** lại (OAuth callback dùng domain production).

**Lưu ý:** API `/api/generate` chạy ~20s — cần gói Vercel hỗ trợ `maxDuration: 60` (Pro) hoặc Hobby có thể timeout.


**Deploy lên Vercel thành công.**

## URL production

**https://blogger-mail-publisher.vercel.app**

Dashboard: https://vercel.com/qlam699s-projects/blogger-mail-publisher

## Đã làm

- Deploy production qua Vercel CLI (đã đăng nhập)
- Truyền env vars: `GEMINI_API_KEY`, `GEMINI_MODEL`, `COMPOSIO_API_KEY`, `COMPOSIO_USER_ID`
- OAuth callback tự dùng `VERCEL_URL` trên Vercel
- API timeout `maxDuration: 60` cho `/api/generate` và `/api/send`
- Thêm `.vercelignore` để không upload `.env` lần sau

## Kiểm tra nhanh

- Trang chủ: **200 OK**
- `/api/auth/status`: Gmail **đã kết nối** (`qlam-user`)

## Việc bạn nên làm

1. Mở https://blogger-mail-publisher.vercel.app và thử tạo + gửi bài
2. **Cố định env vars** trên Vercel (tránh mất sau redeploy):
   - Vercel Dashboard → Project → **Settings → Environment Variables**
   - Thêm: `GEMINI_API_KEY`, `COMPOSIO_API_KEY`, `COMPOSIO_USER_ID`, `GEMINI_MODEL`
3. Nếu OAuth Gmail lỗi trên production, bấm **Kết nối Gmail** lại (callback URL đã là domain Vercel)

## Deploy lại sau này

```bash
bash scripts/deploy-vercel.sh
```

Hoặc:

```bash
npx vercel deploy --prod --yes
```