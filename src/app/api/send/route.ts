import { NextResponse } from "next/server";
import fs from "fs/promises";
import { isGmailConnected, sendBlogEmail } from "@/lib/composio";
import { buildEmailHtml, slugifyTitle } from "@/lib/email-html";
import { getComposioUserId, formatComposioError } from "@/lib/env";
import { createHeroImage } from "@/lib/image-generator";
import type { SendRequest } from "@/types/post";

export const maxDuration = 60;

const BLOGGER_EMAIL_REGEX = /^[^\s@]+@blogger\.com$/i;

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as SendRequest;
    const title = body.title?.trim();
    const emailHtmlBody = buildEmailHtml(body.emailHtmlBody?.trim() ?? "");
    const bloggerEmail = body.bloggerEmail?.trim();
    let heroImagePath = body.heroImagePath?.trim() || "";
    let heroAttachmentName = body.heroAttachmentName?.trim() || "";
    let heroMimeType = body.heroMimeType?.trim() || "image/svg+xml";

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

    let heroReady = false;
    if (heroImagePath) {
      try {
        await fs.access(heroImagePath);
        heroReady = true;
      } catch {
        heroReady = false;
      }
    }

    if (!heroReady) {
      const hero = await createHeroImage(title);
      heroImagePath = hero.filePath;
      heroMimeType = hero.mimeType;
      heroAttachmentName = `${slugifyTitle(title)}-hero.${hero.extension}`;
    } else if (!heroAttachmentName) {
      heroAttachmentName = `${slugifyTitle(title)}-hero.svg`;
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
