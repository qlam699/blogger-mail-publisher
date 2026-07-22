function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing environment variable: ${name}`);
  }
  return value;
}

const COMPOSIO_PROJECT_KEY_HELP =
  "Lấy Project API key tại https://app.composio.dev → Settings → Project Settings → API Keys. " +
  "Không dùng Consumer key (ck_...) từ trang Cursor/MCP Connect.";

export function getComposioApiKey(): string {
  const value = required("COMPOSIO_API_KEY");

  if (value.startsWith("ck_")) {
    throw new Error(
      `COMPOSIO_API_KEY không hợp lệ: bạn đang dùng Consumer key (ck_...). ${COMPOSIO_PROJECT_KEY_HELP}`,
    );
  }

  return value;
}

export function getGeminiApiKey(): string {
  const value = required("GEMINI_API_KEY");

  if (value.startsWith("ck_")) {
    throw new Error(
      "GEMINI_API_KEY không đúng: có vẻ bạn dán nhầm Composio key. Lấy Gemini key tại https://aistudio.google.com/apikey (thường bắt đầu AIza...).",
    );
  }

  return value;
}

export function getComposioUserId(): string {
  return process.env.COMPOSIO_USER_ID?.trim() || "local-user";
}

export function getAppUrl(): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) return configured;

  const vercelUrl = process.env.VERCEL_URL?.trim();
  if (vercelUrl) return `https://${vercelUrl}`;

  return "http://localhost:3000";
}

export function formatComposioError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);

  if (message.includes("Invalid API key") || message.includes("APIKey_InvalidAPIKey")) {
    return `Composio từ chối API key. ${COMPOSIO_PROJECT_KEY_HELP}`;
  }

  return message;
}
