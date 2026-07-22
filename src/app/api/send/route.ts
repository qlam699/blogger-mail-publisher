import { NextResponse } from "next/server";
import fs from "fs/promises";
import { isGmailConnected, sendBlogEmail } from "@/lib/composio";
import { buildEmailHtml } from "@/lib/email-html";
import { getComposioUserId, formatComposioError } from "@/lib/env";
import type { SendRequest } from "@/types/post";

export const maxDuration = 60;

const BLOGGER_EMAIL_REGEX = /^[^\s@]+@blogger\.com$/i;

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as SendRequest;
    const title = body.title?.trim();
    const emailHtmlBody = buildEmailHtml(body.emailHtmlBody?.trim() ?? "");
    const bloggerEmail = body.bloggerEmail?.trim();
    const heroImagePath = body.heroImagePath?.trim();
    const heroAttachmentName =
      body.heroAttachmentName?.trim() || "hero.svg";
    const heroMimeType = body.heroMimeType?.trim() || "image/svg+xml";

    if (!title || !emailHtmlBody) {
      return NextResponse.json(
        { error: "Thiếu tiêu đề hoặc nội dung bài viết." },
        { status: 400 },
      );
    }

    if (!bloggerEmail || !BLOGGER_EMAIL_REGEX.test(bloggerEmail)) {
      return NextResponse.json(
        { error: "Email Blogger không hợp lệ." },
        { status: 400 },
      );
    }

    if (!heroImagePath) {
      return NextResponse.json(
        { error: "Thiếu đường dẫn ảnh hero." },
        { status: 400 },
      );
    }

    try {
      await fs.access(heroImagePath);
    } catch {
      return NextResponse.json(
        { error: "File ảnh hero không còn tồn tại. Hãy tạo lại preview." },
        { status: 400 },
      );
    }

    const userId = getComposioUserId();
    const gmailConnected = await isGmailConnected(userId);

    if (!gmailConnected) {
      return NextResponse.json(
        {
          error:
            "Gmail chưa được kết nối qua Composio. Hãy kết nối trước khi gửi.",
        },
        { status: 403 },
      );
    }

    const sendResult = await sendBlogEmail({
      userId,
      bloggerEmail,
      subject: title,
      emailHtmlBody,
      heroImagePath,
      heroAttachmentName,
      heroMimeType,
    });

    return NextResponse.json({
      success: true,
      message:
        "Đã gửi email tới Blogger (ảnh hero đính kèm Gmail). Bài viết sẽ xuất hiện sau vài phút.",
      messageId: sendResult.messageId,
      gmailUrl: sendResult.displayUrl,
    });
  } catch (error) {
    return NextResponse.json(
      { error: formatComposioError(error) },
      { status: 500 },
    );
  }
}
