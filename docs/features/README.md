# Feature Index

Read only the documents relevant to your task. Shared architecture: [../architecture.md](../architecture.md).

| Feature | Document | Description | Related features |
|---|---|---|---|
| Gmail Connection | [gmail-connection.md](gmail-connection.md) | Composio OAuth connect link and connection status for the single app-wide Composio user (`/api/auth/connect`, `/api/auth/status`). | Blogger Publishing |
| AI Post Generation | [ai-post-generation.md](ai-post-generation.md) | AI mode: Gemini structured JSON post generation with retries and model fallback (`/api/generate`). | Hero Image, Blogger Publishing |
| Manual Post Composition | [manual-post-composition.md](manual-post-composition.md) | Manual mode: title plus editor content turned into a draft on the client, without AI. | Content Editor, Hero Image, Blogger Publishing |
| Content Editor | [content-editor.md](content-editor.md) | `HtmlContentEditor` with Visual / Markdown / HTML views over one HTML value; Markdown conversion helpers. | Manual Post Composition |
| Hero Image | [hero-image.md](hero-image.md) | Title-based 1280×720 SVG hero: client preview (base64) and server temp file for the attachment. | AI Post Generation, Manual Post Composition, Blogger Publishing |
| Preview and Blogger Publishing | [blogger-publishing.md](blogger-publishing.md) | Draft preview, email HTML sanitization, and Gmail send to the Blogger email-posting address with the hero attachment (`/api/send`). | Gmail Connection, Hero Image, AI Post Generation, Manual Post Composition |

## Feature map

```mermaid
flowchart LR
  AI[AI Post Generation] --> PUB[Preview and Blogger Publishing]
  MAN[Manual Post Composition] --> PUB
  ED[Content Editor] --> MAN
  HERO[Hero Image] --> AI & MAN & PUB
  GMAIL[Gmail Connection] --> PUB
```

When adding, renaming, or removing a feature document, update this table (see [../../AGENTS.md](../../AGENTS.md#4-documentation-rules)).
