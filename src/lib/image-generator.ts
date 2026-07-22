import fs from "fs/promises";
import os from "os";
import path from "path";

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function wrapTitle(title: string, maxCharsPerLine = 28): string[] {
  const words = title.split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length > maxCharsPerLine && current) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }

  if (current) lines.push(current);
  return lines.slice(0, 3);
}

function buildHeroSvg(title: string): string {
  const lines = wrapTitle(title);
  const textElements = lines
    .map(
      (line, index) =>
        `<text x="80" y="${220 + index * 56}" fill="#e2e8f0" font-size="42" font-family="Arial, Helvetica, sans-serif" font-weight="700">${escapeXml(line)}</text>`,
    )
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="1280" height="720" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#0f172a"/>
      <stop offset="50%" style="stop-color:#1e3a8a"/>
      <stop offset="100%" style="stop-color:#312e81"/>
    </linearGradient>
  </defs>
  <rect width="1280" height="720" fill="url(#bg)"/>
  <circle cx="1080" cy="140" r="120" fill="#38bdf8" opacity="0.25"/>
  <circle cx="180" cy="580" r="90" fill="#818cf8" opacity="0.2"/>
  <rect x="60" y="120" width="8" height="280" fill="#38bdf8" rx="4"/>
  ${textElements}
  <text x="80" y="500" fill="#94a3b8" font-size="24" font-family="Arial, Helvetica, sans-serif">Blogger Mail Publisher</text>
</svg>`;
}

export async function createHeroImage(title: string): Promise<{
  filePath: string;
  base64: string;
  mimeType: string;
  extension: string;
}> {
  const svg = buildHeroSvg(title);
  const buffer = Buffer.from(svg, "utf8");
  const fileName = `hero-${Date.now()}.svg`;
  const filePath = path.join(os.tmpdir(), fileName);

  await fs.writeFile(filePath, buffer);

  return {
    filePath,
    base64: buffer.toString("base64"),
    mimeType: "image/svg+xml",
    extension: "svg",
  };
}
