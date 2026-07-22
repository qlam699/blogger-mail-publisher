import { NextResponse } from "next/server";
import { generateBlogPost } from "@/lib/generate-post";
import type { GenerateRequest } from "@/types/post";

export const maxDuration = 60;

const BLOGGER_EMAIL_REGEX = /^[^\s@]+@blogger\.com$/i;

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as GenerateRequest;
    const prompt = body.prompt?.trim();
    const bloggerEmail = body.bloggerEmail?.trim();

    if (!prompt || prompt.length < 10) {
      return NextResponse.json(
        { error: "Prompt phải có ít nhất 10 ký tự." },
        { status: 400 },
      );
    }

    if (!bloggerEmail || !BLOGGER_EMAIL_REGEX.test(bloggerEmail)) {
      return NextResponse.json(
        { error: "Email Blogger không hợp lệ (phải kết thúc bằng @blogger.com)." },
        { status: 400 },
      );
    }

    const post = await generateBlogPost(prompt);

    return NextResponse.json({
      title: post.title,
      htmlBody: post.htmlBody,
      emailHtmlBody: post.emailHtmlBody,
      heroImageBase64: post.heroImageBase64,
      heroImagePath: post.heroImagePath,
      heroAttachmentName: post.heroAttachmentName,
      heroMimeType: post.heroMimeType,
      bloggerEmail,
    });
  } catch (error) {
    console.error("[api/generate]", error);
    const message =
      error instanceof Error ? error.message : "Không tạo được bài viết.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
