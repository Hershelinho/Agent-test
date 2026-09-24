# PDF Studio

A self-contained, browser-first PDF application: view, create, edit, annotate,
convert, organize, sign and analyze PDF documents — without uploading files
to a server unless you explicitly ask for an AI feature.

This repository contains two independent projects:

- **`web/`** — the actual application (React + TypeScript, Vite). This is
  everything: viewer, editor, annotations, forms, OCR, conversion,
  compression, security. It runs entirely in the browser; PDF files never
  leave the device unless the user explicitly uses an AI feature.
- **`server/`** — a small Node/Express backend used *only* to proxy AI
  requests (so provider API keys never live in the browser). The app works
  fully without it — every non-AI feature (viewing, editing, annotating,
  forms, OCR, conversion, compression, encryption) runs client-side with no
  backend at all.

## Quick start

```bash
# 1. The app itself
cd web
npm install
npm run dev          # http://localhost:5173

# 2. (Optional) AI backend, in a second terminal
cd server
npm install
cp .env.example .env # optionally set ANTHROPIC_API_KEY
npm run dev           # http://localhost:8787
```

Without the server running, everything except the AI panel works normally.
With it running but no `ANTHROPIC_API_KEY` set, AI features still work in a
local, no-API-key mode (extractive summarization, keyword extraction, a
heuristic proofreader) — set `ANTHROPIC_API_KEY` to unlock the rest
(explain, Q&A, translation, contract analysis, rewriting).

### Building for production

```bash
cd web && npm run build   # outputs web/dist — a static site, deployable anywhere
cd server && npm run build && npm start
```

## Why this stack

| Concern | Choice | Why |
|---|---|---|
| UI | React 19 + TypeScript + Tailwind v4 | Modern, typed, fast to iterate |
| PDF rendering | [pdf.js](https://mozilla.github.io/pdf.js/) | The only mature, actively maintained, license-clean (Apache-2.0) PDF rendering engine for the web. Pinned to 4.10 — the current 6.x line depends on very new JS engine features (`Map.prototype.getOrInsertComputed`) not yet broadly supported. |
| PDF creation/editing | [pdf-lib](https://pdf-lib.js.org/) (MIT) | The only mature pure-JS library that can *write* PDFs (create pages, embed fonts/images, build AcroForm fields, low-level object graph access) |
| Local database | [sql.js](https://sql.js.org/) (real SQLite compiled to WASM) | The spec asks for "SQLite für lokale Daten". Since this is a browser app (no forced Electron/Node runtime), SQLite runs in-process via WASM, persisted into IndexedDB. See `web/src/storage/sqlite.ts` for the swap point if a native backend (Postgres) is added later. |
| OCR | [tesseract.js](https://github.com/naptha/tesseract.js) (Apache-2.0) | Runs entirely client-side |
| DOCX read | [mammoth](https://github.com/mwilliamson/mammoth.js) | DOCX → HTML |
| DOCX write | [docx](https://github.com/dolanmiu/docx) | Pure-JS .docx generation |
| XLSX | [exceljs](https://github.com/exceljs/exceljs) | Read workbooks for XLSX → PDF |
| Markdown | [markdown-it](https://github.com/markdown-it/markdown-it) | Markdown → HTML → PDF |
| State | [zustand](https://github.com/pmndrs/zustand) | Minimal, no boilerplate, works well with a command/history pattern |
| AI backend | small Express server | Keeps provider API keys server-side; the frontend never talks to a third-party AI API directly |

No Adobe code, assets, or APIs of any kind were used or referenced. Every
PDF-format behavior (encryption, outlines, annotations, forms) is implemented
directly against the published ISO 32000-1 PDF specification.

## Project structure

```
web/src/
  pdf/            PDF engine: load/save, page ops, bookmarks, attachments,
                  metadata, search, compression, redaction, security
  annotations/    Annotation command/undo-redo glue, image insertion
  forms/          Form field command/undo-redo glue
  ocr/            Tesseract-based OCR → searchable PDF
  conversion/     Import/export conversions (HTML/Markdown/DOCX/XLSX ⇄ PDF, PDF → images/text)
  signatures/     Visual signature capture (draw/type/upload)
  security/       PDF Standard Security Handler (RC4-40) implemented from the spec: md5.ts, rc4.ts, standardSecurityHandler.ts
  ai/             AI client + panel (talks to server/, never to a third-party API directly)
  storage/        SQLite-via-WASM local DB, autosave/recovery
  state/          zustand stores (documents, ui, annotations, forms, search, dialogs, signatures, toast)
  history/        Generic Command/undo-redo stack used by every editing feature
  components/     UI: layout, toolbar, sidebars, viewer, dialogs, common
  types/          Shared domain types

server/src/
  providers/      Pluggable AI providers (local heuristic + Anthropic); add a new
                  one by implementing `AiProvider` and registering it in registry.ts
  index.ts        Express app: /api/ai/providers, /api/ai/run
```

## What's implemented

Essentially the full feature list from the spec, with real, working
implementations rather than placeholder UI — every button does something.
Highlights:

- **Viewer**: multi-document tabs, virtualized page rendering (only pages
  near the viewport are rasterized — a 500-page PDF does not render 500
  canvases at once), zoom/fit-width/fit-page, rotation (view-only vs.
  persistent page rotation are properly distinct), fullscreen, dark/light
  theme, live search with case-sensitive/whole-word/regex options and
  find-and-*replace*, clickable internal/external links, outline/bookmarks
  panel (create/rename/delete/nest, written back as a real PDF `/Outlines`
  tree on export), document info + metadata editor, embedded-file manager.
- **Creation**: blank PDF, from text, from images, with page size/orientation/
  margins/header/footer/page numbers.
- **Page management**: insert/delete/duplicate/rotate/reorder (drag & drop
  thumbnails)/extract/replace, merge multiple documents, split (every page,
  every N pages, or custom ranges).
- **Editing & annotations**: highlight/underline/strikethrough, sticky notes,
  freehand drawing, shapes (line/arrow/rectangle/circle), stamps, images,
  text boxes (including a click-on-existing-text "edit text" flow), all
  movable/resizable/deletable/recolorable via a shared drag/resize
  component, with full undo/redo through a generic command-stack
  architecture used everywhere in the app.
- **Forms**: a real field editor (text/checkbox/radio/dropdown/listbox/
  button/signature-placeholder) with required/read-only/default value/
  font/tab order/options, baked into a genuine interactive PDF AcroForm on
  export via pdf-lib's form API.
- **Signatures**: draw/type/upload, placed as an image annotation. Clearly
  labeled as a *visual* signature, not a cryptographic one (see below).
- **Redaction**: real redaction — applying it rasterizes the affected page
  (with the black box burned in) and replaces the page's entire vector
  content, so the underlying text is provably gone, not just covered.
- **OCR**: tesseract.js across whole document/range/current page, 5
  languages, produces a genuinely searchable PDF (invisible text layer
  positioned from OCR word boxes).
- **Conversion**: PDF → TXT/HTML/Markdown/DOCX/PNG/JPG; DOCX/XLSX/HTML/
  Markdown/images → PDF.
- **Compression**: 4 quality presets; real JPEG recompression (baseline
  DCTDecode images) plus PDF structural optimization, with a before/after
  size + ratio report.
- **Security**: password protection & permissions via a from-scratch
  implementation of the PDF Standard Security Handler (RC4-40, ISO
  32000-1 §7.6.3) — see `web/src/security/`. Protecting a document exports
  an encrypted *copy* rather than mutating the open document in place,
  because pdf-lib (used everywhere else to keep editing a PDF) cannot read
  back content encrypted this way — see the comment in
  `web/src/pdf/security.ts`.
- **AI**: summarize/explain/ask/extract key points/extract entities/extract
  tables/analyze contract/rewrite/proofread/translate/extract keywords, with
  an explicit consent gate before any text leaves the browser, a pluggable
  server-side provider architecture, and a fully working local (no API key,
  no network) fallback provider.
- **Autosave & recovery**: dirty documents are snapshotted to the local
  SQLite DB every 20s; on next launch a banner offers to restore them.
- **Keyboard shortcuts, drag & drop, error boundary + friendly error
  messages for corrupt/unsupported PDFs.**

## Known limitations / extension points

Implemented as documented, honest stopping points rather than fake UI:

- **Cryptographic digital signatures** (certificate-based, PAdES) are not
  implemented — only visual signatures. The codebase clearly separates
  "visual signature" from "cryptographic signature" in its types
  (`SignatureAnnotation.kind`) so a real PKI-based signing flow can be
  added later without touching the UI.
- **Password protection is RC4-40 only** (the original/simplest PDF Standard
  Security Handler revision). 128-bit RC4 and AES-128/256 use the same
  algorithm shape with a longer key (and, for AES, WebCrypto instead of a
  hand-rolled cipher) — not implemented here to keep the from-scratch crypto
  surface small and auditable. See the doc comment in
  `standardSecurityHandler.ts`.
- **Redaction is page-level, not surgical.** Applying a redaction flattens
  the *entire* affected page to an image (with the black box burned in) to
  *guarantee* the underlying text is gone. True content-stream-level
  redaction (removing only the covered text runs, leaving the rest of the
  page as live vector content) needs a content-stream operator parser —
  documented as the next step in `web/src/pdf/redaction.ts`.
- **PPTX → PDF is not implemented** (no button for it) — turning OOXML slide
  XML into a laid-out PDF page needs a real layout engine; the app doesn't
  fake this and simply doesn't offer it as an option.
- **Shapes/images/text boxes/stamps are flattened on export**, not written
  as editable native PDF annotation objects (unlike highlight/underline/
  strikethrough/notes, which *are* real PDF annotations). Building general
  `/AP` appearance streams for arbitrary shapes is a larger task — see the
  doc comment in `web/src/pdf/bakeAnnotations.ts`.
- **Re-importing annotations from a previously-exported PDF** back into the
  editable overlay is not implemented — a freshly opened PDF's own
  highlight/underline/strikethrough/note annotations render via pdf.js but
  don't yet populate the app's editable annotation list.
- **Reading an existing AcroForm** from an opened PDF into the app's form
  editor is not implemented (creating new fields and filling them, and
  exporting a real AcroForm, is).

## Testing

```bash
cd web
npm run test        # vitest unit tests (crypto primitives against RFC/known
                     # vectors, undo/redo stack semantics, bookmark tree ops,
                     # page-range math, page-size resolution)
npm run test:e2e     # Playwright: open/render, search, annotate+undo, save
```

## Privacy

- No PDF content is sent anywhere unless you explicitly use an AI feature,
  and even then only after an explicit in-app consent step.
- AI requests always go through your own `server/` instance; the browser
  never holds a provider API key.
- Local data (recent files, autosave snapshots, settings) lives in a SQLite
  database inside your browser's IndexedDB storage — never uploaded.
