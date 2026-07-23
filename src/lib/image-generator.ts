import fs from "fs/promises";
import os from "os";
import path from "path";
import { buildHeroSvg } from "./hero-svg";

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
