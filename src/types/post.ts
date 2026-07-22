export interface GeneratedPost {
  title: string;
  /** HTML có ảnh base64 — chỉ dùng preview trên web */
  htmlBody: string;
  /** HTML gửi email — không nhúng ảnh, ảnh gửi kèm attachment */
  emailHtmlBody: string;
  heroImageBase64: string;
  heroImagePath: string;
  heroAttachmentName: string;
}

export interface GenerateRequest {
  prompt: string;
  bloggerEmail: string;
}

export interface SendRequest {
  title: string;
  emailHtmlBody: string;
  bloggerEmail: string;
  heroImagePath: string;
  heroAttachmentName: string;
}

export interface AuthStatusResponse {
  gmailConnected: boolean;
  userId: string;
}
