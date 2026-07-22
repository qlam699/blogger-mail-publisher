export async function readApiJson<T = Record<string, unknown>>(
  res: Response,
): Promise<T> {
  const contentType = res.headers.get("content-type") ?? "";
  const text = await res.text();

  if (contentType.includes("application/json")) {
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new Error("Máy chủ trả JSON không hợp lệ.");
    }
  }

  const snippet = text.replace(/\s+/g, " ").slice(0, 160);
  if (res.status === 504 || /timeout|timed out/i.test(text)) {
    throw new Error(
      "Request hết thời gian (timeout). Thử lại hoặc rút ngắn prompt.",
    );
  }

  throw new Error(
    `Máy chủ trả lỗi HTML (HTTP ${res.status}) thay vì JSON. ${snippet || "Không có nội dung."}`,
  );
}
