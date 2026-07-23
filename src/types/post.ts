export interface GeneratedPost {
  title: string;
  htmlBody: string;
  emailHtmlBody: string;
  heroImageBase64: string;
  heroImagePath: string;
  heroAttachmentName: string;
  heroMimeType: string;
}

export interface GenerateRequest {
  prompt: string;
  bloggerEmail: string;
}

export interface SendRequest {
  title: string;
  emailHtmlBody: string;
  bloggerEmail: string;
  /** Optional — server creates SVG hero from title when missing/expired */
  heroImagePath?: string;
  heroAttachmentName?: string;
  heroMimeType?: string;
}

export interface AuthStatusResponse {
  gmailConnected: boolean;
  userId: string;
}
