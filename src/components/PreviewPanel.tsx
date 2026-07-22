"use client";

interface PreviewPanelProps {
  title: string;
  htmlBody: string;
  bloggerEmail: string;
  onBack: () => void;
  onSend: () => void;
  sending: boolean;
}

export function PreviewPanel({
  title,
  htmlBody,
  bloggerEmail,
  onBack,
  onSend,
  sending,
}: PreviewPanelProps) {
  return (
    <section className="mt-8 rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 px-6 py-4 dark:border-zinc-800">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">
            Xem trước bài viết
          </p>
          <h2 className="mt-1 text-lg font-semibold text-zinc-900 dark:text-zinc-50">
            {title}
          </h2>
          <p className="mt-1 text-sm text-zinc-500">
            Gửi tới:{" "}
            <span className="font-mono text-zinc-700 dark:text-zinc-300">
              {bloggerEmail}
            </span>
          </p>
          <p className="mt-1 text-xs text-zinc-400">
            Ảnh hero sẽ gửi dưới dạng tệp đính kèm Gmail (không nhúng URL ngoài).
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onBack}
            disabled={sending}
            className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-900"
          >
            Sửa lại
          </button>
          <button
            type="button"
            onClick={onSend}
            disabled={sending}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 disabled:opacity-50"
          >
            {sending ? "Đang gửi..." : "Gửi lên Blogger"}
          </button>
        </div>
      </div>

      <div
        className="prose prose-zinc max-w-none px-6 py-6 dark:prose-invert"
        dangerouslySetInnerHTML={{ __html: htmlBody }}
      />
    </section>
  );
}
