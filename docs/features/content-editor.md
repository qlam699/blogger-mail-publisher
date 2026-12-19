# Content Editor (Visual / Markdown / HTML)

## 1. Overview

`HtmlContentEditor` is a lightweight, dependency-free rich-text editor (apart from Markdown conversion) used by [manual post composition](manual-post-composition.md). It edits a single **HTML string** and offers three views:

- **Visual**: a `contentEditable` area with a formatting toolbar.
- **Markdown**: a textarea with GitHub Flavored Markdown, converted to HTML on every keystroke.
- **HTML**: a raw HTML textarea.

No third-party editor (TipTap, Quill, etc.) is used. This is a deliberate choice to keep the bundle small (per `DEV_SPEC.md`).

## 2. Business Rules

- The canonical value is always HTML (`value` / `onChange(html)`). Markdown is a local editing representation only.
- Every emitted HTML string passes through `stripScripts` (removes `<script>...</script>` blocks).
- Markdown output is additionally stripped of inline `on*=` event handlers, and `href`/`src` values starting with `javascript:` become `#` (`stripUnsafe` in `src/lib/markdown.ts`).
- Switching views:
  - From Visual: the current `innerHTML` is emitted first.
  - Into Markdown: the current HTML is converted to Markdown with `htmlToMarkdown` (best effort).
  - Into Visual: `innerHTML` is set from the current HTML on the next animation frame.
  - HTML view edits the value directly.
- HTML → Markdown conversion (Turndown): ATX headings (`##`), fenced code blocks, `-` bullets, `*` emphasis. `table`, `iframe`, and `figure` elements are kept as raw HTML inside the Markdown.

## 3. User Flow

1. The editor opens in Visual. A placeholder is shown when it is empty and unfocused.
2. The Visual toolbar has B, I, P, H2, UL, OL, Quote, and Link. Link prompts for a URL via `window.prompt`.
3. The user can switch between Visual, Markdown, and HTML at any time. Content carries over, subject to conversion losses.
4. Pasting in Visual inserts clipboard `text/html` (or plain text) via `insertHTML` after script stripping.

## 4. Technical Implementation

- Component: `src/components/HtmlContentEditor.tsx` (`"use client"`).
  - Props: `value`, `onChange`, optional `className`, `placeholder` (HTML view placeholder).
  - State: `view: "visual" | "html" | "markdown"`, `markdown` (Markdown text), `focused`.
  - Refs: `editorRef` (contentEditable), `focusedRef`, `lastEmittedRef` (avoids overwriting the DOM with the value it just emitted).
  - A `useEffect` syncs external `value` into the Visual DOM only when the editor is not focused.
  - Formatting uses `document.execCommand` (`bold`, `italic`, `formatBlock`, `insertUnorderedList`, `insertOrderedList`, `createLink`, `insertHTML`).
- Conversion helpers: `src/lib/markdown.ts` (client-safe)
  - `markdownToHtml(md)` — `marked.parse(md, { gfm: true, async: false })` → `stripUnsafe` → trim. Empty input returns `""`.
  - `htmlToMarkdown(html)` — lazily created `TurndownService` singleton.

## 6. Dependencies and Integrations

- `marked` (Markdown → HTML), `turndown` (HTML → Markdown), `@types/turndown` (dev).
- Used by [manual-post-composition.md](manual-post-composition.md) only.

## 8. Permissions and Security

- Sanitization is minimal and regex-based. The Visual and HTML views do **not** remove `on*` attributes or `javascript:` URLs; only the Markdown path does. Output is later rendered with `dangerouslySetInnerHTML` in the preview.

## 9. Error Handling and Edge Cases

- HTML → Markdown is lossy: inline styles, classes, and attributes without a Markdown equivalent are dropped. Round-tripping HTML → Markdown → HTML can change markup.
- Markdown text is held in component state only. It is rebuilt from HTML each time the Markdown tab is entered. When the editor unmounts (e.g. while previewing), it reopens in Visual view.
- `document.execCommand` is deprecated but still supported by browsers. Toolbar behavior can vary slightly between browsers.
- Plain-text paste is inserted as HTML, so text that contains markup is interpreted as markup.
- Visual-view emptiness for the placeholder is computed by stripping tags, `<br>`, and `&nbsp;` from `value`.

## 10. Testing

No automated tests. Manual check:

- Type Markdown (headings, lists, links, tables) and switch to Visual and HTML to confirm the rendered result.
- Start from HTML and switch to Markdown to confirm the conversion.
- Preview the post to confirm the HTML reaches the draft.

## 11. Source Code References

- `src/components/HtmlContentEditor.tsx`
- `src/lib/markdown.ts`
- `src/components/PublisherForm.tsx` (usage in the manual form)

## 12. Change History

- Initial Visual ↔ HTML dual editor.
- Added Markdown view (`marked` + `turndown`, `src/lib/markdown.ts`).
