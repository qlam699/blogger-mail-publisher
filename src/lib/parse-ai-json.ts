export interface BlogPostJson {
  title?: string;
  htmlBody?: string;
}

function stripCodeFence(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return match ? match[1].trim() : trimmed;
}

/** Escape raw control chars inside JSON string literals (common Gemini issue). */
export function sanitizeJsonControlChars(input: string): string {
  let result = "";
  let inString = false;
  let escaped = false;

  for (let i = 0; i < input.length; i++) {
    const char = input[i];

    if (escaped) {
      result += char;
      escaped = false;
      continue;
    }

    if (char === "\\") {
      result += char;
      escaped = true;
      continue;
    }

    if (char === '"') {
      inString = !inString;
      result += char;
      continue;
    }

    if (inString) {
      const code = char.charCodeAt(0);
      if (char === "\n") {
        result += "\\n";
        continue;
      }
      if (char === "\r") {
        result += "\\r";
        continue;
      }
      if (char === "\t") {
        result += "\\t";
        continue;
      }
      if (code < 0x20) {
        result += `\\u${code.toString(16).padStart(4, "0")}`;
        continue;
      }
    }

    result += char;
  }

  return result;
}

export function parseBlogPostJson(raw: string): BlogPostJson {
  const jsonText = stripCodeFence(raw);

  try {
    return JSON.parse(jsonText) as BlogPostJson;
  } catch {
    try {
      return JSON.parse(sanitizeJsonControlChars(jsonText)) as BlogPostJson;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`Không parse được JSON từ AI: ${message}`);
    }
  }
}
