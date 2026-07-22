import path from "path";
import os from "os";
import { Composio } from "@composio/core";
import { getComposioApiKey, getAppUrl } from "./env";

let client: Composio | null = null;

export function getComposio(): Composio {
  if (!client) {
    client = new Composio({
      apiKey: getComposioApiKey(),
      // Upload file local (ảnh hero trong tmp) → Gmail nhận dưới dạng attachment thật
      dangerouslyAllowAutoUploadDownloadFiles: true,
      fileUploadDirs: [os.tmpdir()],
    });
  }
  return client;
}

export async function isGmailConnected(userId: string): Promise<boolean> {
  const composio = getComposio();
  const response = await composio.connectedAccounts.list({
    userIds: [userId],
    toolkitSlugs: ["gmail"],
  });

  return (
    response.items?.some(
      (account) => account.status === "ACTIVE" && !account.isDisabled,
    ) ?? false
  );
}

export async function createGmailConnectUrl(userId: string): Promise<string> {
  const composio = getComposio();
  const session = await composio.create(userId);
  const connection = await session.authorize("gmail", {
    callbackUrl: getAppUrl(),
  });

  if (!connection.redirectUrl) {
    throw new Error("Không lấy được link kết nối Gmail từ Composio.");
  }

  return connection.redirectUrl;
}

export interface SendBlogEmailResult {
  messageId?: string;
  displayUrl?: string;
  logId?: string;
}

export async function sendBlogEmail(params: {
  userId: string;
  bloggerEmail: string;
  subject: string;
  emailHtmlBody: string;
  heroImagePath: string;
  heroAttachmentName: string;
  heroMimeType?: string;
}): Promise<SendBlogEmailResult> {
  const composio = getComposio();

  // Stage file qua Composio (bắt buộc cho API), Gmail nhận là tệp đính kèm — không nhúng URL vào HTML
  const uploaded = await composio.files.upload({
    file: params.heroImagePath,
    toolSlug: "GMAIL_SEND_EMAIL",
    toolkitSlug: "gmail",
  });

  const attachment = {
    name:
      params.heroAttachmentName ||
      path.basename(params.heroImagePath) ||
      uploaded.name,
    mimetype: params.heroMimeType || "image/svg+xml",
    s3key: uploaded.s3key,
  };

  const result = await composio.tools.execute("GMAIL_SEND_EMAIL", {
    userId: params.userId,
    arguments: {
      recipient_email: params.bloggerEmail,
      subject: params.subject,
      body: params.emailHtmlBody,
      is_html: true,
      attachment,
    },
    dangerouslySkipVersionCheck: true,
  });

  if (!result.successful) {
    throw new Error(
      result.error ??
        "Gmail từ chối gửi email. Kiểm tra kết nối Gmail và email Blogger.",
    );
  }

  const data = result.data as {
    id?: string;
    display_url?: string;
  };

  return {
    messageId: data.id,
    displayUrl: data.display_url,
    logId: result.logId,
  };
}
