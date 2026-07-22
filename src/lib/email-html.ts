/** HTML gửi qua Gmail — không nhúng base64 hay URL ngoài; ảnh gửi bằng attachment. */
export function buildEmailHtml(htmlBody: string): string {
  return htmlBody
    .replace(/\{\{HERO_IMAGE\}\}/gi, "")
    .replace(
      /<p>\s*<img[^>]*src="data:image\/[^\"]+"[^>]*>\s*<\/p>/gi,
      "",
    )
    .replace(
      /<img[^>]*src="https?:\/\/[^\"]*(composio|googleusercontent|backend\.composio)[^\"]*"[^>]*>/gi,
      "",
    )
    .trim();
}

export function buildPreviewHtml(
  contentHtml: string,
  heroBase64: string,
  title: string,
  mimeType = "image/svg+xml",
): string {
  const heroTag = `<p><img src="data:${mimeType};base64,${heroBase64}" alt="${title.replace(/"/g, "&quot;")}" style="width:100%;max-width:820px;border-radius:12px;margin:16px 0;" /></p>`;
  return `${heroTag}\n${contentHtml}`;
}

export function slugifyTitle(title: string): string {
  return title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "hero";
}
