import { GoogleGenerativeAI, SchemaType, type ResponseSchema } from "@google/generative-ai";
import { createHeroImage } from "./image-generator";
import { getGeminiApiKey } from "./env";
import {
  formatGeminiError,
  getGeminiModelCandidates,
  shouldTryNextModel,
  withGeminiRetry,
} from "./gemini";
import { parseBlogPostJson } from "./parse-ai-json";
import { buildEmailHtml, buildPreviewHtml, slugifyTitle } from "./email-html";
import type { GeneratedPost } from "@/types/post";

const SYSTEM_PROMPT = `Bạn là biên tập viên blog chuyên nghiệp. Viết bài blog bằng tiếng Việt, rõ ràng, hữu ích.

Trả về JSON hợp lệ với 2 trường:
- "title": tiêu đề bài (ngắn gọn, hấp dẫn, tối đa 120 ký tự)
- "htmlBody": nội dung HTML fragment (KHÔNG có thẻ html/head/body), gồm:
  - Đoạn mở đầu
  - 3-6 mục với thẻ h2
  - Danh sách ul/ol khi phù hợp
  - blockquote cho tips
  - pre/code cho ví dụ code nếu cần
  - Chèn placeholder {{HERO_IMAGE}} ngay sau đoạn mở đầu (ảnh sẽ gửi riêng dưới dạng tệp đính kèm Gmail, KHÔNG dùng thẻ img hay URL ảnh trong htmlBody)
  - Style inline nhẹ: font-family Arial, line-height 1.7, màu #1f2937
  - KHÔNG dùng script, iframe hay form
  - htmlBody phải là JSON string hợp lệ: không xuống dòng thật trong chuỗi, dùng \\n nếu cần`;

const RESPONSE_SCHEMA: ResponseSchema = {
  type: SchemaType.OBJECT,
  properties: {
    title: { type: SchemaType.STRING },
    htmlBody: { type: SchemaType.STRING },
  },
  required: ["title", "htmlBody"],
};

async function generateWithModel(
  modelName: string,
  prompt: string,
): Promise<string> {
  const genAI = new GoogleGenerativeAI(getGeminiApiKey());
  const model = genAI.getGenerativeModel({
    model: modelName,
    systemInstruction: SYSTEM_PROMPT,
    generationConfig: {
      temperature: 0.7,
      responseMimeType: "application/json",
      responseSchema: RESPONSE_SCHEMA,
    },
  });

  const result = await model.generateContent(
    `Viết bài blog theo yêu cầu sau:\n\n${prompt}`,
  );

  const raw = result.response.text();
  if (!raw) {
    throw new Error("AI không trả về nội dung.");
  }

  return raw;
}

async function generateRawContent(prompt: string): Promise<string> {
  const models = getGeminiModelCandidates();
  let lastError: unknown;

  for (const modelName of models) {
    try {
      return await withGeminiRetry(() => generateWithModel(modelName, prompt));
    } catch (error) {
      lastError = error;
      if (!shouldTryNextModel(error)) {
        throw error;
      }
    }
  }

  throw lastError ?? new Error(formatGeminiError(lastError));
}

export async function generateBlogPost(prompt: string): Promise<GeneratedPost> {
  let raw: string;

  try {
    raw = await generateRawContent(prompt);
  } catch (error) {
    throw new Error(formatGeminiError(error));
  }

  const parsed = parseBlogPostJson(raw);
  const title = parsed.title?.trim();
  const htmlBody = parsed.htmlBody?.trim();

  if (!title || !htmlBody) {
    throw new Error("AI trả về dữ liệu không hợp lệ.");
  }

  const hero = await createHeroImage(title);
  const contentHtml = buildEmailHtml(htmlBody);
  const heroAttachmentName = `${slugifyTitle(title)}-hero.${hero.extension}`;

  return {
    title,
    htmlBody: buildPreviewHtml(
      contentHtml,
      hero.base64,
      title,
      hero.mimeType,
    ),
    emailHtmlBody: contentHtml,
    heroImageBase64: hero.base64,
    heroImagePath: hero.filePath,
    heroAttachmentName,
    heroMimeType: hero.mimeType,
  };
}
