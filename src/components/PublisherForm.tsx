"use client";

import { useCallback, useEffect, useState } from "react";
import { PreviewPanel } from "./PreviewPanel";
import { readApiJson } from "@/lib/api-client";
import { buildEmailHtml, buildPreviewHtml, slugifyTitle } from "@/lib/email-html";
import { heroSvgToBase64 } from "@/lib/hero-svg";

type PublishMode = "ai" | "manual";

interface DraftPost {
  title: string;
  htmlBody: string;
  emailHtmlBody: string;
  heroImagePath: string;
  heroAttachmentName: string;
  heroMimeType: string;
  bloggerEmail: string;
}

export function PublisherForm() {
  const [mode, setMode] = useState<PublishMode>("ai");
  const [prompt, setPrompt] = useState("");
  const [manualTitle, setManualTitle] = useState("");
  const [manualHtml, setManualHtml] = useState("");
  const [bloggerEmail, setBloggerEmail] = useState(
    "qlamxmaster.postdine@blogger.com",
  );
  const [gmailConnected, setGmailConnected] = useState<boolean | null>(null);
  const [userId, setUserId] = useState("");
  const [loading, setLoading] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [draft, setDraft] = useState<DraftPost | null>(null);

  const loadAuthStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/status");
      const data = await readApiJson<{
        error?: string;
        gmailConnected?: boolean;
        userId?: string;
      }>(res);
      if (!res.ok) throw new Error(data.error ?? "Không kiểm tra được Gmail.");
      setGmailConnected(Boolean(data.gmailConnected));
      setUserId(data.userId ?? "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi kiểm tra Gmail.");
      setGmailConnected(false);
    }
  }, []);

  useEffect(() => {
    void loadAuthStatus();
  }, [loadAuthStatus]);

  function switchMode(next: PublishMode) {
    setMode(next);
    setError(null);
    setSuccess(null);
    setDraft(null);
  }

  async function handleConnectGmail() {
    setConnecting(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/connect", { method: "POST" });
      const data = await readApiJson<{ error?: string; connectUrl?: string }>(
        res,
      );
      if (!res.ok) throw new Error(data.error ?? "Không tạo được link kết nối.");
      if (!data.connectUrl) throw new Error("Thiếu connectUrl từ máy chủ.");

      window.open(data.connectUrl, "_blank", "noopener,noreferrer");
      setSuccess("Hoàn tất OAuth trong tab mới, sau đó bấm 'Kiểm tra lại'.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kết nối Gmail thất bại.");
    } finally {
      setConnecting(false);
    }
  }

  async function handleGenerate(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);
    setDraft(null);

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, bloggerEmail }),
      });

      const data = await readApiJson<{
        error?: string;
        title?: string;
        htmlBody?: string;
        emailHtmlBody?: string;
        heroImagePath?: string;
        heroAttachmentName?: string;
        heroMimeType?: string;
        bloggerEmail?: string;
      }>(res);
      if (!res.ok) throw new Error(data.error ?? "Tạo bài viết thất bại.");
      if (!data.title || !data.htmlBody || !data.emailHtmlBody) {
        throw new Error("Máy chủ trả về bài viết không đầy đủ.");
      }

      setDraft({
        title: data.title,
        htmlBody: data.htmlBody,
        emailHtmlBody: data.emailHtmlBody,
        heroImagePath: data.heroImagePath ?? "",
        heroAttachmentName: data.heroAttachmentName ?? "hero.svg",
        heroMimeType: data.heroMimeType ?? "image/svg+xml",
        bloggerEmail: data.bloggerEmail ?? bloggerEmail,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Tạo bài viết thất bại.");
    } finally {
      setLoading(false);
    }
  }

  function handleManualPreview(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    const title = manualTitle.trim();
    const rawHtml = manualHtml.trim();

    if (!title) {
      setError("Vui lòng nhập tiêu đề.");
      return;
    }
    if (!rawHtml) {
      setError("Vui lòng nhập nội dung HTML.");
      return;
    }

    const emailHtmlBody = buildEmailHtml(rawHtml);
    if (!emailHtmlBody) {
      setError("Nội dung HTML không hợp lệ sau khi làm sạch.");
      return;
    }

    const heroBase64 = heroSvgToBase64(title);
    const htmlBody = buildPreviewHtml(
      emailHtmlBody,
      heroBase64,
      title,
      "image/svg+xml",
    );

    setDraft({
      title,
      htmlBody,
      emailHtmlBody,
      heroImagePath: "",
      heroAttachmentName: `${slugifyTitle(title)}-hero.svg`,
      heroMimeType: "image/svg+xml",
      bloggerEmail,
    });
  }

  async function handleSend() {
    if (!draft) return;

    setSending(true);
    setError(null);
    setSuccess(null);

    try {
      const payload: Record<string, string> = {
        title: draft.title,
        emailHtmlBody: draft.emailHtmlBody,
        bloggerEmail: draft.bloggerEmail,
      };

      if (draft.heroImagePath) {
        payload.heroImagePath = draft.heroImagePath;
        payload.heroAttachmentName = draft.heroAttachmentName;
        payload.heroMimeType = draft.heroMimeType;
      }

      const res = await fetch("/api/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await readApiJson<{
        error?: string;
        message?: string;
        gmailUrl?: string;
      }>(res);
      if (!res.ok) throw new Error(data.error ?? "Gửi email thất bại.");

      const gmailLink = data.gmailUrl
        ? ` Xem trong Gmail: ${data.gmailUrl}`
        : "";
      setSuccess(`${data.message ?? "Đã gửi."}${gmailLink}`);
      setDraft(null);
      setPrompt("");
      setManualTitle("");
      setManualHtml("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gửi email thất bại.");
    } finally {
      setSending(false);
    }
  }

  const inputClass =
    "mt-2 w-full rounded-xl border border-zinc-300 bg-white px-4 py-3 text-sm text-zinc-900 outline-none ring-blue-500 focus:ring-2 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100";

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10">
      <header className="mb-8">
        <p className="text-sm font-medium text-blue-600">Local Web App</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
          Blogger Mail Publisher - QLam
        </h1>
        <p className="mt-2 max-w-2xl text-zinc-600 dark:text-zinc-400">
          Tạo bằng AI hoặc nhập HTML thủ công, xem preview, rồi gửi lên Blogger
          qua Gmail + Composio.
        </p>
      </header>

      <div className="mb-6 rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-900/50">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
              Trạng thái Gmail
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              User ID: <span className="font-mono">{userId || "..."}</span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                gmailConnected
                  ? "bg-green-100 text-green-700"
                  : "bg-amber-100 text-amber-700"
              }`}
            >
              {gmailConnected === null
                ? "Đang kiểm tra..."
                : gmailConnected
                  ? "Đã kết nối"
                  : "Chưa kết nối"}
            </span>
            {!gmailConnected && (
              <>
                <button
                  type="button"
                  onClick={handleConnectGmail}
                  disabled={connecting}
                  className="rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-700 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900"
                >
                  {connecting ? "Đang mở..." : "Kết nối Gmail"}
                </button>
                <button
                  type="button"
                  onClick={() => void loadAuthStatus()}
                  className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-white dark:border-zinc-700 dark:text-zinc-200"
                >
                  Kiểm tra lại
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {success && (
        <div className="mb-4 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
          {success}
        </div>
      )}

      {!draft && (
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
          <div className="mb-6 inline-flex rounded-xl border border-zinc-200 p-1 dark:border-zinc-700">
            <button
              type="button"
              onClick={() => switchMode("ai")}
              className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                mode === "ai"
                  ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                  : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
              }`}
            >
              AI
            </button>
            <button
              type="button"
              onClick={() => switchMode("manual")}
              className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                mode === "manual"
                  ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                  : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
              }`}
            >
              Thủ công
            </button>
          </div>

          {mode === "ai" ? (
            <form onSubmit={handleGenerate}>
              <label className="block">
                <span className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                  Yêu cầu bài viết (prompt)
                </span>
                <textarea
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  rows={6}
                  placeholder="VD: Viết bài hướng dẫn dùng Cursor với MCP, có ví dụ thực tế và tips cho người mới..."
                  className={inputClass}
                  required
                />
              </label>

              <label className="mt-4 block">
                <span className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                  Email Blogger
                </span>
                <input
                  type="email"
                  value={bloggerEmail}
                  onChange={(e) => setBloggerEmail(e.target.value)}
                  placeholder="yourblog.secretword@blogger.com"
                  className={`${inputClass} font-mono`}
                  required
                />
                <p className="mt-1 text-xs text-zinc-500">
                  Lấy tại Blogger → Settings → Email → Secret email address
                </p>
              </label>

              <button
                type="submit"
                disabled={loading}
                className="mt-6 w-full rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50 sm:w-auto"
              >
                {loading ? "Đang tạo bài + ảnh..." : "Tạo bài viết & Xem preview"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleManualPreview}>
              <label className="block">
                <span className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                  Tiêu đề
                </span>
                <input
                  type="text"
                  value={manualTitle}
                  onChange={(e) => setManualTitle(e.target.value)}
                  placeholder="Tiêu đề bài viết"
                  className={inputClass}
                  required
                />
              </label>

              <label className="mt-4 block">
                <span className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                  Nội dung HTML
                </span>
                <textarea
                  value={manualHtml}
                  onChange={(e) => setManualHtml(e.target.value)}
                  rows={12}
                  placeholder={'<p>Mở đầu...</p>\n<h2>Mục 1</h2>\n<p>...</p>'}
                  className={`${inputClass} font-mono`}
                  required
                />
                <p className="mt-1 text-xs text-zinc-500">
                  HTML fragment (không cần html/head/body). Ảnh hero SVG sẽ tự
                  tạo từ tiêu đề khi gửi.
                </p>
              </label>

              <label className="mt-4 block">
                <span className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                  Email Blogger
                </span>
                <input
                  type="email"
                  value={bloggerEmail}
                  onChange={(e) => setBloggerEmail(e.target.value)}
                  placeholder="yourblog.secretword@blogger.com"
                  className={`${inputClass} font-mono`}
                  required
                />
                <p className="mt-1 text-xs text-zinc-500">
                  Lấy tại Blogger → Settings → Email → Secret email address
                </p>
              </label>

              <button
                type="submit"
                className="mt-6 w-full rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 sm:w-auto"
              >
                Xem preview
              </button>
            </form>
          )}
        </div>
      )}

      {draft && (
        <PreviewPanel
          title={draft.title}
          htmlBody={draft.htmlBody}
          bloggerEmail={draft.bloggerEmail}
          onBack={() => setDraft(null)}
          onSend={() => void handleSend()}
          sending={sending}
        />
      )}
    </div>
  );
}
