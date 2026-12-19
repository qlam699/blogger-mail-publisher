import { marked } from "marked";
import TurndownService from "turndown";

function stripUnsafe(html: string): string {
  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|src)\s*=\s*("|')\s*javascript:[^"']*\2/gi, '$1="#"');
}

/** Markdown (GFM) -> HTML fragment. */
export function markdownToHtml(markdown: string): string {
  if (!markdown.trim()) return "";
  const html = marked.parse(markdown, { gfm: true, async: false });
  return stripUnsafe(html).trim();
}

let turndown: TurndownService | null = null;

function getTurndown(): TurndownService {
  if (!turndown) {
    turndown = new TurndownService({
      headingStyle: "atx",
      codeBlockStyle: "fenced",
      bulletListMarker: "-",
      emDelimiter: "*",
    });
    // Keep tables (no GFM plugin) as raw HTML instead of flattening to text.
    turndown.keep(["table", "iframe", "figure"]);
  }
  return turndown;
}

/** HTML fragment -> Markdown (best effort; unsupported tags are kept as HTML). */
export function htmlToMarkdown(html: string): string {
  if (!html.trim()) return "";
  return getTurndown().turndown(html).trim();
}
