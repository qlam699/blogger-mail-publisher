const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";

/** Chỉ dùng model còn được Google hỗ trợ (không dùng gemini-1.5-flash — đã ngừng). */
const FALLBACK_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.0-flash",
  "gemini-2.0-flash-lite",
  "gemini-flash-latest",
] as const;

export function getGeminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
}

export function getGeminiModelCandidates(): string[] {
  const primary = getGeminiModel();
  const ordered = [primary, ...FALLBACK_MODELS];
  return [...new Set(ordered)];
}

export function isGeminiModelNotFoundError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return message.includes("404") && message.includes("models/");
}

export function isGeminiQuotaError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return (
    message.includes("429") ||
    message.includes("quota") ||
    message.includes("Quota exceeded") ||
    message.includes("RESOURCE_EXHAUSTED")
  );
}

export function isGeminiRetryableError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return (
    message.includes("503") ||
    message.includes("429") ||
    message.includes("high demand") ||
    message.includes("overloaded") ||
    message.includes("UNAVAILABLE") ||
    message.includes("Resource exhausted")
  );
}

export function shouldTryNextModel(error: unknown): boolean {
  return (
    isGeminiRetryableError(error) ||
    isGeminiModelNotFoundError(error) ||
    isGeminiQuotaError(error)
  );
}

export function formatGeminiError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);

  if (isGeminiQuotaError(error)) {
    return (
      "Gemini API hết quota (free tier). App đã thử nhiều model — hãy đợi vài phút, " +
      "hoặc bật billing tại https://aistudio.google.com/apikey"
    );
  }

  if (isGeminiRetryableError(error)) {
    return (
      "Gemini đang quá tải tạm thời. App đã thử nhiều model dự phòng — hãy thử lại sau vài phút."
    );
  }

  if (isGeminiModelNotFoundError(error)) {
    return (
      "Model Gemini không khả dụng với API key này. " +
      "Thử GEMINI_MODEL=gemini-2.5-flash trong .env"
    );
  }

  return message;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function withGeminiRetry<T>(
  fn: () => Promise<T>,
  retries = 2,
): Promise<T> {
  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (!isGeminiRetryableError(error) || attempt === retries) {
        throw error;
      }
      await sleep(1000 * (attempt + 1));
    }
  }

  throw lastError;
}
