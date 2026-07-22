"use client";

import { useCallback, useEffect, useState } from "react";
import { PreviewPanel } from "./PreviewPanel";
import { readApiJson } from "@/lib/api-client";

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
  const [prompt, setPrompt] = useState("");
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

  async function handleSend() {
    if (!draft) return;

    setSending(true);
    setError(null);
    setSuccess(null);

    try {
      const res = await fetch("/api/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: draft.title,
          emailHtmlBody: draft.emailHtmlBody,
          bloggerEmail: draft.bloggerEmail,
          heroImagePath: draft.heroImagePath,
          heroAttachmentName: draft.heroAttachmentName,
          heroMimeType: draft.heroMimeType,
        }),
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
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gửi email thất bại.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10">
      <header className="mb-8">
        <p className="text-sm font-medium text-blue-600">Local Web App</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
          Blogger Mail Publisher
        </h1>
        <p className="mt-2 max-w-2xl text-zinc-600 dark:text-zinc-400">
          Nhập yêu cầu bài viết, xem preview, rồi gửi lên Blogger qua Gmail +
          Composio.
        </p>
      </header>

      <div className="mb-6 rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-900/50">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
              Trạng thái Gmail (Composio)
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
        <form
          onSubmit={handleGenerate}
          className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-950"
        >
          <label className="block">
            <span className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
              Yêu cầu bài viết (prompt)
            </span>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={6}
              placeholder="VD: Viết bài hướng dẫn dùng Cursor với MCP, có ví dụ thực tế và tips cho người mới..."
              className="mt-2 w-full rounded-xl border border-zinc-300 bg-white px-4 py-3 text-sm text-zinc-900 outline-none ring-blue-500 focus:ring-2 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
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
              className="mt-2 w-full rounded-xl border border-zinc-300 bg-white px-4 py-3 text-sm font-mono text-zinc-900 outline-none ring-blue-500 focus:ring-2 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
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
