# BrainBox — COMPLETE AGENT INSTRUCTION MANUAL

### For AI Coding Agents (Cursor, Claude Code, Copilot, Windsurf, etc.)

> **READ THIS ENTIRE FILE BEFORE WRITING A SINGLE LINE OF CODE.**
> This document is the single source of truth. Every architectural decision, every feature, every UI element, every API route, every color — is defined here. Do not deviate. Do not invent. Do not assume. If something is not defined here, ask before implementing.

---

## TABLE OF CONTENTS

1. [Project Overview](#1-project-overview)
2. [Tech Stack &amp; Versions](#2-tech-stack--versions)
3. [Repository Structure](#3-repository-structure)
4. [Environment Variables](#4-environment-variables)
5. [Database Schema](#5-database-schema)
6. [Feature Specifications](#6-feature-specifications)
7. [Backend API Specification](#7-backend-api-specification)
8. [AI Services Specification](#8-ai-services-specification)
9. [Docker &amp; Containerization](#9-docker--containerization)
10. [UI/UX Design System](#10-uiux-design-system)
11. [Page &amp; Component Specifications](#11-page--component-specifications)
12. [Auth Flow](#12-auth-flow)
13. [Search Architecture](#13-search-architecture)
14. [Error Handling Standards](#14-error-handling-standards)
15. [Code Quality Standards](#15-code-quality-standards)
16. [Build &amp; Run Instructions](#16-build--run-instructions)

---

## 1. PROJECT OVERVIEW

### What is BrainBox?

BrainBox is a **personal digital vault and second-brain platform**. Users dump any kind of daily-use data — links, photos, videos, PDFs, text notes, audio clips — into a single input. The system automatically detects the type, sends it to an AI pipeline for categorization and tagging, stores it, generates a semantic embedding, and makes everything discoverable through both keyword and AI-powered semantic search.

### The Problem

People save things across WhatsApp, browser bookmarks, phone notes, Google Drive, and email drafts — scattered everywhere, impossible to find later. BrainBox is one place: paste anything, find it anytime — even with vague queries like "that flower photo" or "the article about system design".

### Core Value Propositions

- **One input for everything** — no friction, no categorization effort from the user
- **AI does the organizing** — category, subcategory, title, description, tags auto-generated
- **Find anything** — keyword + semantic search means even vague queries return results
- **Private by design** — every item scoped to the user, zero cross-user data leakage
- **Fast** — Groq-powered AI for near-instant categorization

### Users

Multi-user SaaS model. Each user has their own isolated vault. Auth via Supabase. Backend enforces `user_id` scoping on every single query — users never see each other's data under any circumstance.

---

## 2. TECH STACK & VERSIONS

### Backend

| Technology            | Version | Purpose                               |
| --------------------- | ------- | ------------------------------------- |
| Node.js               | 20 LTS  | Runtime                               |
| TypeScript            | 5.x     | Type safety                           |
| Express               | 4.x     | HTTP server                           |
| Groq SDK              | latest  | LLM + embeddings (replaces OpenAI)    |
| Anthropic SDK         | latest  | Claude Vision for image understanding |
| pg (node-postgres)    | 8.x     | PostgreSQL client                     |
| Multer                | 1.x     | File upload handling                  |
| @supabase/supabase-js | 2.x     | Auth token verification               |
| pdf-parse             | 1.x     | PDF text extraction                   |
| dotenv                | 16.x    | Environment config                    |
| express-async-errors  | 3.x     | Async error propagation               |
| cors                  | 2.x     | Cross-origin config                   |
| uuid                  | 9.x     | UUID generation                       |

### Frontend

| Technology            | Version           | Purpose                |
| --------------------- | ----------------- | ---------------------- |
| Next.js               | 14.x (App Router) | React framework        |
| TypeScript            | 5.x               | Type safety            |
| Tailwind CSS          | 3.x               | Utility-first styling  |
| @supabase/supabase-js | 2.x               | Auth client            |
| axios                 | 1.x               | HTTP client            |
| lucide-react          | 0.383.x           | Icon system            |
| date-fns              | 3.x               | Date formatting        |
| clsx                  | 2.x               | Conditional classnames |

### Infrastructure

| Technology       | Purpose                                          |
| ---------------- | ------------------------------------------------ |
| Docker           | Backend containerization                         |
| Docker Compose   | Multi-service orchestration                      |
| Supabase         | PostgreSQL + Auth + pgvector                     |
| Local disk (dev) | File storage (`/app/uploads` inside container) |

### AI Providers

| Provider                                           | Used For                                                    |
| -------------------------------------------------- | ----------------------------------------------------------- |
| **Groq** (`llama-3.3-70b-versatile`)       | Text categorization, tagging, title/description generation  |
| **Anthropic Claude** (`claude-opus-4-5`)   | Image understanding (vision — Groq doesn't support vision) |
| **Groq** (embeddings via `llama3-8b-8192`) | Semantic embeddings for vector search                       |

> **Note on Embeddings:** Groq doesn't have a native embedding endpoint as of now. Use the Groq chat completion API to generate embeddings by prompting it to return a JSON array of floats, OR use `nomic-embed-text` via the Ollama API if available. Alternatively, use the **`text-embedding-inference`** approach described in Section 8. The preferred fallback is: generate a rich text description with Groq and use PostgreSQL full-text search as the primary mechanism, with a simplified embedding generated via a hash-based or TF-IDF approach. See Section 8 for exact implementation.

---

## 3. REPOSITORY STRUCTURE

```
BrainBox/
├── AGENT_INSTRUCTIONS.md         ← THIS FILE
├── context.md                    ← Project context summary
├── docker-compose.yml            ← Orchestrates backend + optional services
├── .env.example                  ← Template for environment variables
├── .gitignore
│
├── backend/
│   ├── Dockerfile                ← Backend container definition
│   ├── .dockerignore
│   ├── package.json
│   ├── tsconfig.json
│   ├── .env                      ← Backend env (never commit)
│   ├── uploads/                  ← File storage (volume-mounted in Docker)
│   └── src/
│       ├── index.ts              ← Express app entry point
│       ├── types/
│       │   └── index.ts          ← Shared TypeScript interfaces
│       ├── db/
│       │   ├── client.ts         ← PostgreSQL pool instance
│       │   └── schema.sql        ← Full DB schema (run once in Supabase)
│       ├── routes/
│       │   ├── upload.ts         ← POST /api/upload
│       │   ├── items.ts          ← GET/DELETE/PATCH /api/items
│       │   ├── search.ts         ← GET /api/search
│       │   └── categories.ts     ← GET /api/categories
│       ├── services/
│       │   ├── detector.ts       ← Content type detection
│       │   ├── ai.ts             ← Groq + Claude AI calls
│       │   ├── embeddings.ts     ← Vector embedding generation
│       │   ├── storage.ts        ← Local disk file operations
│       │   └── extractor.ts      ← PDF text + URL metadata extraction
│       └── middleware/
│           ├── auth.ts           ← Supabase JWT verification
│           └── upload.ts         ← Multer configuration
│
└── frontend/
    ├── package.json
    ├── tsconfig.json
    ├── tailwind.config.ts
    ├── next.config.ts
    ├── .env.local                 ← Frontend env (never commit)
    ├── public/
    │   └── vault-icon.svg
    └── app/
        ├── globals.css
        ├── layout.tsx
        ├── page.tsx               ← Root redirect
        ├── (auth)/
        │   ├── login/
        │   │   └── page.tsx
        │   └── signup/
        │       └── page.tsx
        ├── dashboard/
        │   └── page.tsx           ← Main vault view
        ├── search/
        │   └── page.tsx           ← Search results
        └── category/
            └── [slug]/
                └── page.tsx       ← Browse by category
        components/
        ├── layout/
        │   ├── Header.tsx
        │   ├── Sidebar.tsx
        │   └── PageWrapper.tsx
        ├── upload/
        │   ├── UploadInput.tsx    ← The single magic input
        │   └── UploadProgress.tsx
        ├── items/
        │   ├── ItemCard.tsx
        │   ├── ItemGrid.tsx
        │   ├── ItemModal.tsx
        │   └── ItemSkeleton.tsx
        ├── search/
        │   └── SearchBar.tsx
        ├── categories/
        │   └── CategorySidebar.tsx
        └── ui/
            ├── Button.tsx
            ├── Badge.tsx
            ├── Toast.tsx
            └── EmptyState.tsx
        lib/
        ├── supabase.ts
        ├── api.ts
        └── utils.ts
        types/
        └── index.ts
        hooks/
        ├── useItems.ts
        ├── useSearch.ts
        └── useCategories.ts
```

---

## 4. ENVIRONMENT VARIABLES

### `backend/.env`

```env
# Server
PORT=4000
NODE_ENV=development

# Database (get from Supabase → Settings → Database → URI)
DATABASE_URL=postgresql://postgres:[PASSWORD]@db.[PROJECT_REF].supabase.co:5432/postgres

# Supabase Auth (get from Supabase → Settings → API)
SUPABASE_URL=https://[PROJECT_REF].supabase.co
SUPABASE_SERVICE_KEY=[service_role_key]

# AI Providers
GROQ_API_KEY=gsk_[your_groq_key]
ANTHROPIC_API_KEY=sk-ant-[your_anthropic_key]

# File Storage
UPLOAD_DIR=./uploads
MAX_FILE_SIZE_MB=50

# CORS
FRONTEND_URL=http://localhost:3000
```

### `frontend/.env.local`

```env
NEXT_PUBLIC_SUPABASE_URL=https://[PROJECT_REF].supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=[anon_public_key]
NEXT_PUBLIC_API_URL=http://localhost:4000
```

### `.env.example` (commit this, not the real .env)

```env
PORT=4000
NODE_ENV=development
DATABASE_URL=postgresql://postgres:PASSWORD@db.PROJECT.supabase.co:5432/postgres
SUPABASE_URL=https://PROJECT.supabase.co
SUPABASE_SERVICE_KEY=your_service_role_key
GROQ_API_KEY=gsk_your_groq_key
ANTHROPIC_API_KEY=sk-ant-your_key
UPLOAD_DIR=./uploads
MAX_FILE_SIZE_MB=50
FRONTEND_URL=http://localhost:3000
```

---

## 5. DATABASE SCHEMA

Run this entire SQL block in Supabase → SQL Editor → New query → Run.

```sql
-- ============================================
-- BrainBox DATABASE SCHEMA
-- Run once in Supabase SQL Editor
-- ============================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pg_trgm; -- for fuzzy text search

-- ============================================
-- ITEMS TABLE
-- Core table storing every saved item
-- ============================================
CREATE TABLE public.items (
  -- Identity
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

  -- Classification
  type          TEXT NOT NULL CHECK (type IN ('link', 'image', 'video', 'pdf', 'note', 'audio')),
  category      TEXT NOT NULL CHECK (category IN ('Links', 'Images', 'Videos', 'PDFs', 'Notes', 'Audio')),
  subcategory   TEXT,

  -- Content
  title         TEXT NOT NULL,
  description   TEXT,
  tags          TEXT[] NOT NULL DEFAULT '{}',
  raw_content   TEXT,           -- original URL or pasted text
  extracted_text TEXT,          -- text extracted from PDF or image OCR

  -- File info (nullable for text/link items)
  file_path     TEXT,           -- relative path on disk: "userId/uuid.ext"
  file_url      TEXT,           -- API URL: "/api/files/userId/uuid.ext"
  file_name     TEXT,           -- original filename
  file_size     BIGINT,         -- bytes
  mime_type     TEXT,

  -- AI metadata
  ai_confidence FLOAT DEFAULT 1.0,   -- 0-1, how confident the AI was
  embedding     vector(1536),         -- semantic embedding for similarity search

  -- Extra structured info
  metadata      JSONB NOT NULL DEFAULT '{}',
  -- metadata examples:
  -- For links: { "og_title": "...", "og_description": "...", "domain": "github.com", "favicon": "..." }
  -- For images: { "width": 1920, "height": 1080, "format": "jpeg" }
  -- For video:  { "duration": 120, "platform": "youtube", "video_id": "abc123" }
  -- For audio:  { "duration": 45, "bitrate": 128 }
  -- For PDF:    { "pages": 24, "author": "...", "subject": "..." }

  -- Timestamps
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================
-- ROW LEVEL SECURITY
-- Users can only access their own items
-- ============================================
ALTER TABLE public.items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users_own_items_select" ON public.items
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "users_own_items_insert" ON public.items
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "users_own_items_update" ON public.items
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "users_own_items_delete" ON public.items
  FOR DELETE USING (auth.uid() = user_id);

-- ============================================
-- INDEXES
-- ============================================

-- Full-text search index on title + description + tags
CREATE INDEX items_fts_idx ON public.items
  USING gin(
    to_tsvector('english',
      COALESCE(title, '') || ' ' ||
      COALESCE(description, '') || ' ' ||
      COALESCE(array_to_string(tags, ' '), '') || ' ' ||
      COALESCE(extracted_text, '')
    )
  );

-- Trigram index for fuzzy search
CREATE INDEX items_title_trgm_idx ON public.items USING gin(title gin_trgm_ops);

-- Vector similarity index (IVFFlat for cosine similarity)
CREATE INDEX items_embedding_idx ON public.items
  USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);

-- Category + user filter index
CREATE INDEX items_user_category_idx ON public.items(user_id, category);

-- User + created_at for paginated listing
CREATE INDEX items_user_created_idx ON public.items(user_id, created_at DESC);

-- ============================================
-- TRIGGERS
-- ============================================

CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER items_updated_at_trigger
  BEFORE UPDATE ON public.items
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================
-- USER STATS VIEW
-- Efficient aggregated stats per user
-- ============================================
CREATE OR REPLACE VIEW public.user_vault_stats AS
SELECT
  user_id,
  COUNT(*) AS total_items,
  COUNT(*) FILTER (WHERE category = 'Links') AS total_links,
  COUNT(*) FILTER (WHERE category = 'Images') AS total_images,
  COUNT(*) FILTER (WHERE category = 'Videos') AS total_videos,
  COUNT(*) FILTER (WHERE category = 'PDFs') AS total_pdfs,
  COUNT(*) FILTER (WHERE category = 'Notes') AS total_notes,
  COUNT(*) FILTER (WHERE category = 'Audio') AS total_audio,
  COALESCE(SUM(file_size), 0) AS total_storage_bytes,
  MAX(created_at) AS last_saved_at
FROM public.items
GROUP BY user_id;
```

---

## 6. FEATURE SPECIFICATIONS

This section defines every feature in detail. Build each one completely and correctly.

---

### FEATURE 1 — Universal Upload Input

**What it is:** A single textarea+dropzone at the top of the dashboard. The user's one and only interaction point for saving things.

**Behavior:**

- Accepts three input modes simultaneously:

  1. **Text paste** — user types or pastes text/URLs into the textarea
  2. **File drop** — user drags a file onto the component area (whole dropzone highlights)
  3. **File browse** — clicking "Upload file" opens OS file picker
- **Submission triggers:**

  - Clicking "Save to Vault" button
  - `⌘+Enter` (Mac) or `Ctrl+Enter` (Windows) keyboard shortcut
  - Dropping a file (auto-submits immediately on drop, no button press needed)
- **During processing (loading state):**

  - Button shows animated spinner + "Analyzing..."
  - Textarea is disabled, cannot type
  - Show a subtle animated progress bar under the input (indeterminate)
  - Show a status message that cycles: "Detecting type..." → "AI analyzing..." → "Saving..."
- **Success state:**

  - Textarea clears instantly
  - Button briefly shows "✓ Saved" with a green tint for 1.5 seconds
  - New item card animates into the grid at the top (fade + slide down)
  - Toast notification appears bottom-right: "Saved to [Category] → [Subcategory]"
- **Error state:**

  - Button returns to normal
  - Toast notification: red, shows specific error message
  - Textarea content is preserved (user doesn't lose their input)
- **File validation (client-side before upload):**

  - Allowed: `image/*`, `video/*`, `audio/*`, `application/pdf`
  - Max size: 50MB
  - If file exceeds limit: show inline error immediately, don't submit
- **Visual details:**

  - When dragging a file over the window: entire dropzone border glows amber
  - Inside the textarea: placeholder text rotates every 3 seconds between:
    - "Paste a link..."
    - "Type a note or idea..."
    - "Drop an image, PDF, or file..."
    - "Save anything to your vault..."
  - Small row of supported type icons shown below textarea (🔗 📝 🖼 🎥 📄 🎵)

---

### FEATURE 2 — AI Processing Pipeline

**What it is:** The backend pipeline that runs on every upload. This is the core intelligence of the app.

**Pipeline steps (in order):**

#### Step 2.1 — Type Detection (`detector.ts`)

Rules (in priority order):

```
If file uploaded:
  → check file.mimetype
  → image/* → "image"
  → video/* → "video"
  → audio/* → "audio"
  → application/pdf → "pdf"

If text input:
  → try URL parse
  → if valid URL:
      → hostname contains youtube.com / youtu.be / vimeo.com / dailymotion.com → "video"
      → pathname ends in .jpg/.jpeg/.png/.gif/.webp → "image"
      → pathname ends in .mp4/.mov/.webm → "video"
      → pathname ends in .mp3/.wav/.m4a → "audio"
      → pathname ends in .pdf → "pdf"
      → otherwise → "link"
  → if not URL → "note"
```

#### Step 2.2 — Content Extraction (`extractor.ts`)

For each type, extract rich text content to feed to the AI:

- **link:** Fetch the URL with axios, extract `og:title`, `og:description`, `og:image`, `<title>`, first 500 chars of body text. Store domain and favicon URL in metadata.
- **image:** Pass directly to Claude Vision (base64). No pre-extraction.
- **video:** If YouTube URL, extract video ID and fetch oEmbed API for title/description. Otherwise use URL + filename.
- **pdf:** Use `pdf-parse` to extract all text. Use first 4000 chars for AI. Store page count in metadata.
- **audio:** Use filename + any ID3 tags if accessible. Store duration if detectable.
- **note:** Use raw text as-is.

#### Step 2.3 — AI Analysis (`ai.ts`)

Call either Groq or Anthropic depending on content type:

- **Text content (link, note, pdf, audio, video):** → Groq `llama-3.3-70b-versatile`
- **Image content:** → Anthropic Claude `claude-opus-4-5` (vision)

**Exact system prompt to use:**

```
You are BrainBox's intelligent content organizer. Analyze the provided content and return ONLY a valid JSON object — no explanation, no markdown, no code fences, just raw JSON.

FIXED CATEGORIES (choose exactly one):
- "Links" — web URLs, articles, websites
- "Images" — photos, illustrations, screenshots, diagrams
- "Videos" — video content, YouTube links, clips
- "PDFs" — documents, reports, books, invoices, forms
- "Notes" — text, ideas, reminders, quotes, code snippets
- "Audio" — music, podcasts, voice notes, sound clips

SUBCATEGORY RULES:
- Invent a specific, descriptive subcategory (1-3 words)
- Examples: "Nature Photography", "Dev Tutorial", "Tax Invoice", "Book Summary", "Quick Idea", "Podcast Episode", "Product Receipt", "Research Paper", "Social Post", "Code Snippet"
- Be specific, not generic. "Article" is bad. "React Performance Article" is good.

TAGS RULES:
- Generate 6-10 highly specific, searchable tags
- Think about what the user will search for in 6 months
- Include: topic keywords, entities (people, places, brands), content type descriptors
- All lowercase, single words or short hyphenated phrases

OUTPUT FORMAT (strict):
{
  "category": "<fixed category>",
  "subcategory": "<specific subcategory>",
  "title": "<descriptive title, 10-70 characters, no quotes>",
  "description": "<2-3 sentences describing content, what it is, why it matters, key points>",
  "tags": ["tag1", "tag2", "tag3", ...]
}
```

**Fallback:** If AI call fails or JSON parse fails, use these defaults:

```json
{
  "category": "<derived from type>",
  "subcategory": "General",
  "title": "<first 60 chars of raw_content or filename>",
  "description": "",
  "tags": ["<type>"]
}
```

#### Step 2.4 — Embedding Generation (`embeddings.ts`)

Generate a 1536-dimensional embedding for semantic search.

**Implementation:** Since Groq doesn't have a native embedding API, use the following approach:

```typescript
// Build a rich text string from all AI-generated fields
const embeddingInput = [
  item.title,
  item.description,
  item.tags.join(' '),
  item.subcategory,
  item.category,
  item.extracted_text?.substring(0, 500) || ''
].filter(Boolean).join('\n');

// Use Groq to generate a "pseudo-embedding" via completion
// OR — preferred — call the free Hugging Face inference API
// for nomic-embed-text or all-MiniLM-L6-v2
```

**Preferred embedding implementation:**

Use the Hugging Face Inference API (free tier) for real embeddings:

```typescript
async function generateEmbedding(text: string): Promise<number[]> {
  const response = await fetch(
    'https://api-inference.huggingface.co/pipeline/feature-extraction/sentence-transformers/all-MiniLM-L6-v2',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        // No auth header needed for public models on free tier
      },
      body: JSON.stringify({ inputs: text, options: { wait_for_model: true } })
    }
  );
  const result = await response.json();
  // all-MiniLM-L6-v2 returns 384 dims — pad to 1536 or change schema to vector(384)
  return Array.isArray(result[0]) ? result[0] : result;
}
```

> **Schema note:** If using `all-MiniLM-L6-v2` (384 dims), change the DB schema: `embedding vector(384)`. Update the index accordingly. This is the recommended approach.

**Fallback if HuggingFace is unavailable:** Store NULL in embedding column. Full-text search still works. Semantic search gracefully degrades.

#### Step 2.5 — Database Insert

Insert all data with a single parameterized query. Never use string interpolation for SQL. Return the created item (without embedding field) in the response.

---

### FEATURE 3 — Dashboard / Vault View

**What it is:** The main page users land on after login. Shows their entire vault.

**Layout:** Two-column layout:

- Left: collapsible sidebar (categories + stats)
- Right: main content area (upload input + item grid)

**Item Grid:**

- Responsive CSS grid: 1 col (mobile) → 2 col (sm) → 3 col (lg) → 4 col (xl)
- Items sorted by `created_at DESC` by default
- Infinite scroll OR "Load more" button (prefer Load more for simplicity) — 24 items per page
- Skeleton loading cards while fetching

**Category Sidebar:**

- Shows all 6 fixed categories always (even if count is 0)
- Each category shows: icon, name, item count badge
- Clicking a category filters the grid
- "All" option at top (default selected)
- Below fixed categories: list of AI-generated subcategories for the active category
- Subcategory click further filters
- Bottom of sidebar: storage used (X items, X MB)

**Sort & Filter Bar** (above the grid):

- Sort dropdown: "Newest first" | "Oldest first" | "A-Z"
- Filter by type (small icon buttons): All | Links | Images | Videos | PDFs | Notes | Audio
- Item count: "24 of 156 items"

**Empty States:**

- No items at all: full-page illustrated empty state with call-to-action
- Category has no items: smaller inline empty state
- See Section 11 for exact copy

---

### FEATURE 4 — Item Card

**What it is:** The visual representation of a saved item in the grid.

**Card anatomy (top to bottom):**

```
┌─────────────────────────────┐
│ [THUMBNAIL / TYPE ICON]     │  ← 160px tall for images; 80px icon area for others
├─────────────────────────────┤
│ [Category dot] Subcategory  │  ← small colored dot + subcategory text
│                             │
│ TITLE (2 lines max)         │  ← semibold, truncated
│                             │
│ Description (3 lines max)   │  ← muted, smaller
│                             │
│ [tag] [tag] [tag]  ·  2h ago│  ← tags + relative time
└─────────────────────────────┘
```

**Type-specific thumbnail behavior:**

- **Images:** Show actual image as card header (object-cover, 160px height). On hover: zoom slightly.
- **Videos:** Show play icon overlay on dark background. If YouTube, show YouTube thumbnail via `https://img.youtube.com/vi/[VIDEO_ID]/mqdefault.jpg`.
- **PDFs:** Show PDF icon on a warm-tinted surface.
- **Links:** Show favicon + domain name. If `og:image` available, show as thumbnail.
- **Notes:** Show first 100 chars of text content on a textured surface.
- **Audio:** Show waveform icon on an indigo-tinted surface.

**Card interactions:**

- Hover: subtle upward translate + border glow (amber tint)
- Click anywhere on card → opens ItemModal
- Right-click → context menu (Copy, Open, Delete) — optional enhancement

**Card badges:**

- Top-right corner: small pill badge showing type icon
- If item was found via semantic search: show "AI match" badge in teal

---

### FEATURE 5 — Item Detail Modal

**What it is:** Full-screen overlay showing complete item details.

**Opens on:** clicking any item card.
**Closes on:** clicking backdrop, pressing Escape, or X button.

**Modal sections:**

#### Header

- Category breadcrumb: `Images → Nature Photography`
- Close button (X) top-right
- Time saved: "Saved 2 hours ago · June 5, 2026"

#### Preview Area (type-specific)

- **Images:** Full-width image, max 400px height, object-contain, click to open fullscreen
- **Videos:** Embedded YouTube/Vimeo iframe if platform video; else video element for uploaded files
- **PDFs:** "Open PDF" button + page count; preview first page if possible
- **Links:** Large favicon, domain, og:image if available
- **Audio:** HTML5 audio player element with controls
- **Notes:** Full text in a monospace-ish styled block

#### Content

- **Title** (large, display font)
- **Description** (full, not truncated)
- **Tags** — all tags as clickable badges (clicking a tag searches for it)
- **Raw content** — for links: clickable URL; for notes: full text with copy button

#### Actions Row

- "Open" / "Visit Link" / "Download" (context-dependent)
- "Copy to clipboard" (copies URL or text)
- "Edit tags" — inline tag editor (add/remove tags, save)
- "Delete" (red, with confirmation prompt "Delete this item? This cannot be undone." + confirm/cancel)

---

### FEATURE 6 — Global Search

**What it is:** A persistent search bar in the header. Submitting navigates to `/search?q=query`.

**Search behavior:**

The search runs TWO queries in parallel on the backend and merges results:

1. **Full-text search** — PostgreSQL `to_tsvector` + `plainto_tsquery`. Searches: title, description, tags, extracted_text. Returns ranked results.
2. **Semantic search** — cosine similarity via pgvector (`<=>` operator). Uses embedding of the search query. Returns top 20 by similarity. Only include results with similarity > 0.65.

**Result merging logic:**

- Deduplicate by `id`
- Keyword matches rank first
- Semantic-only matches appended after
- Show "AI match" badge on semantic-only results

**Search results page layout:**

- Query displayed prominently: `Results for "flower"`
- Result count: "14 results (8 keyword · 6 AI matches)"
- Same grid as dashboard
- Filter tabs: All | Keyword Matches | AI Matches
- If zero results: empty state with suggestions ("Try a broader search", "Check your spelling")

**Search UX details:**

- Debounced live preview: as user types (300ms debounce), show a dropdown with top 5 quick results (no navigation needed)
- Recent searches: stored in localStorage, shown as chips below search bar when focused
- Keyboard navigation: arrow keys navigate dropdown results, Enter opens first result or navigates to search page

---

### FEATURE 7 — Category Browser

**Route:** `/category/[slug]` where slug is the lowercase category name (e.g., `/category/images`)

**What it is:** A dedicated page for browsing one category with its subcategories.

**Layout:**

- Large category header with icon + name + item count
- Subcategory horizontal filter pills (All Subcategories | Nature | Screenshots | etc.)
- Same grid as dashboard
- Each subcategory pill shows count

---

### FEATURE 8 — Authentication Pages

**Login page:** Email + password form. "Forgot password" link. Link to signup.
**Signup page:** Email + password form. Password min 8 chars. Link to login.
**Post-signup:** Show "Check your email" confirmation state (Supabase sends confirmation email).
**Auth errors:** Inline error messages under the form, specific (not generic).

**Session management:**

- On load of protected pages: check session. If no session → redirect to `/login`.
- On login success → redirect to `/dashboard`.
- Supabase handles refresh tokens automatically.
- Logout: calls `supabase.auth.signOut()`, redirects to `/login`, clears local state.

---

### FEATURE 9 — Toast Notifications

**What it is:** A global notification system. Bottom-right positioned. Max 3 toasts visible.

**Toast types:**

- `success` — green accent, checkmark icon
- `error` — red accent, X icon
- `info` — amber accent, info icon
- `loading` — spinner, no auto-dismiss

**Behavior:**

- Auto-dismiss after 4 seconds (success/info)
- Errors stay until dismissed or 8 seconds
- Loading toasts stay until explicitly dismissed programmatically
- Entrance: slide up from bottom-right
- Exit: fade out + slide right

**When to show toasts:**

- Upload success: "✓ Saved to [Category] → [Subcategory]"
- Upload error: "Failed to save — [specific reason]"
- Delete success: "Item deleted"
- Copy: "Copied to clipboard"
- Network error: "Connection error — please try again"

---

### FEATURE 10 — Keyboard Shortcuts

Implement a global keyboard shortcut system:

| Shortcut                      | Action                                                     |
| ----------------------------- | ---------------------------------------------------------- |
| `/`                         | Focus search bar                                           |
| `⌘K` / `Ctrl+K`          | Open command palette (search + recent items)               |
| `⌘+Enter` / `Ctrl+Enter` | Submit upload input                                        |
| `Escape`                    | Close modal / clear search                                 |
| `←` `→`                 | Navigate between items in modal                            |
| `D`                         | Delete selected item (when modal open, after confirmation) |

---

### FEATURE 11 — Responsive Design

Every page must work perfectly at these breakpoints:

| Breakpoint | Width      | Layout changes                                                    |
| ---------- | ---------- | ----------------------------------------------------------------- |
| Mobile     | < 640px    | Single column, sidebar hidden (hamburger menu), simplified header |
| Tablet     | 640-1024px | 2-column grid, sidebar collapsible                                |
| Desktop    | > 1024px   | 3-4 column grid, sidebar always visible                           |

Mobile-specific:

- Upload input is always pinned at bottom of screen as a floating action area
- Header is minimal: logo + search icon + avatar
- Sidebar becomes a bottom sheet

---

## 7. BACKEND API SPECIFICATION

All routes (except health) require `Authorization: Bearer <supabase_jwt>` header.

### `GET /health`

No auth required.

```json
{ "status": "ok", "timestamp": "2026-06-05T10:00:00Z", "version": "1.0.0" }
```

### `POST /api/upload`

Content-Type: `multipart/form-data`

**Body fields:**

- `text` (string, optional) — pasted text or URL
- `file` (file, optional) — uploaded file

One of `text` or `file` must be present.

**Response 201:**

```json
{
  "item": {
    "id": "uuid",
    "type": "image",
    "category": "Images",
    "subcategory": "Nature Photography",
    "title": "Purple wildflowers in morning light",
    "description": "A close-up photograph of purple wildflowers...",
    "tags": ["flowers", "nature", "purple", "macro", "wildflowers"],
    "raw_content": null,
    "file_url": "/api/files/user-id/uuid.jpg",
    "metadata": { "width": 3024, "height": 4032, "format": "jpeg", "size": 2483920 },
    "created_at": "2026-06-05T10:00:00Z"
  }
}
```

**Response 400:** Missing input, file too large, unsupported type
**Response 401:** Invalid/missing token
**Response 500:** AI failure, DB failure

---

### `GET /api/items`

Query params:

- `category` (optional) — "Images", "Links", etc.
- `subcategory` (optional) — "Nature Photography", etc.
- `type` (optional) — "image", "link", etc.
- `sort` (optional) — "newest" (default) | "oldest" | "az"
- `limit` (optional) — default 24, max 100
- `offset` (optional) — default 0

**Response 200:**

```json
{
  "items": [...],
  "total": 156,
  "limit": 24,
  "offset": 0
}
```

---

### `GET /api/items/:id`

**Response 200:** `{ "item": {...} }`
**Response 404:** Item not found or doesn't belong to user

---

### `DELETE /api/items/:id`

Deletes item from DB and file from disk.

**Response 200:** `{ "success": true }`
**Response 404:** Item not found

---

### `PATCH /api/items/:id`

Update tags only (v1 scope).

**Body:** `{ "tags": ["tag1", "tag2"] }`
**Response 200:** `{ "item": {...updated item...} }`

---

### `GET /api/search`

Query params:

- `q` (required) — search query string
- `limit` (optional) — default 40

**Response 200:**

```json
{
  "items": [...],
  "query": "flower",
  "keyword_count": 8,
  "semantic_count": 6,
  "total": 14
}
```

---

### `GET /api/categories`

**Response 200:**

```json
{
  "categories": [
    {
      "name": "Images",
      "total": 47,
      "subcategories": [
        { "name": "Nature Photography", "count": 12 },
        { "name": "Screenshots", "count": 8 }
      ]
    }
  ],
  "stats": {
    "total_items": 156,
    "total_storage_bytes": 892349440
  }
}
```

---

### `GET /api/files/:userId/:filename`

Serves static files from the uploads directory. No auth check (files are UUID-named, obscure by default). In production, add signed URL validation.

---

## 8. AI SERVICES SPECIFICATION

### `services/ai.ts` — Full Implementation Guide

```typescript
import Groq from 'groq-sdk';
import Anthropic from '@anthropic-ai/sdk';

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

// GROQ MODEL — use this exact model string
const GROQ_MODEL = 'llama-3.3-70b-versatile';

// ANTHROPIC MODEL — use this exact model string  
const ANTHROPIC_MODEL = 'claude-opus-4-5';

// SYSTEM PROMPT — do not modify
const SYSTEM_PROMPT = `[see Feature 2, Step 2.3 above]`;

// For text content:
export async function analyzeTextContent(type, rawContent) {
  const response = await groq.chat.completions.create({
    model: GROQ_MODEL,
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: `Content type: ${type}\n\nContent:\n${rawContent.substring(0, 4000)}` }
    ],
    temperature: 0.3,      // lower = more consistent
    max_tokens: 600,
    response_format: { type: 'json_object' }  // Groq supports this
  });
  return JSON.parse(response.choices[0].message.content);
}

// For images:
export async function analyzeImageContent(filePath) {
  const imageBuffer = fs.readFileSync(filePath);
  const base64 = imageBuffer.toString('base64');
  const mediaType = detectMediaType(filePath); // image/jpeg, image/png, etc.

  const response = await anthropic.messages.create({
    model: ANTHROPIC_MODEL,
    max_tokens: 600,
    system: SYSTEM_PROMPT,
    messages: [{
      role: 'user',
      content: [
        {
          type: 'image',
          source: { type: 'base64', media_type: mediaType, data: base64 }
        },
        {
          type: 'text',
          text: 'Content type: image\n\nAnalyze this image and return the JSON.'
        }
      ]
    }]
  });
  
  const text = response.content[0].type === 'text' ? response.content[0].text : '{}';
  return JSON.parse(text.replace(/```json|```/g, '').trim());
}
```

### `services/embeddings.ts` — Full Implementation Guide

```typescript
// Preferred: HuggingFace Inference API (free, no key required for public models)
export async function generateEmbedding(text: string): Promise<number[] | null> {
  try {
    const response = await fetch(
      'https://api-inference.huggingface.co/pipeline/feature-extraction/sentence-transformers/all-MiniLM-L6-v2',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inputs: text.substring(0, 512),
          options: { wait_for_model: true }
        })
      }
    );
  
    if (!response.ok) return null;
    const result = await response.json();
    return Array.isArray(result) ? result : null;
  } catch {
    console.warn('Embedding generation failed — semantic search will be unavailable for this item');
    return null;
  }
}

// DB schema change: use vector(384) for all-MiniLM-L6-v2
// Update schema.sql: embedding vector(384)
// Update index: USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100)
```

### `services/extractor.ts` — Full Implementation Guide

```typescript
// URL metadata extraction
export async function extractURLMetadata(url: string): Promise<{
  title?: string;
  description?: string;
  ogImage?: string;
  domain: string;
  favicon: string;
}> {
  // Fetch HTML, parse og: meta tags
  // Use cheerio or simple regex
  // Timeout after 5 seconds
  // Never throw — return partial data
}

// PDF text extraction
export async function extractPDFText(filePath: string): Promise<{
  text: string;
  pageCount: number;
  author?: string;
}> {
  // Use pdf-parse
  // Return first 8000 chars of text
}

// YouTube metadata
export async function extractYouTubeMetadata(url: string): Promise<{
  videoId: string;
  title: string;
  description: string;
  thumbnailUrl: string;
}> {
  // Parse video ID from URL
  // Fetch https://www.youtube.com/oembed?url=...&format=json
}
```

---

## 9. DOCKER & CONTAINERIZATION

### `backend/Dockerfile`

```dockerfile
# ============================================
# BrainBox BACKEND — DOCKERFILE
# Multi-stage build for production efficiency
# ============================================

# ---- Build stage ----
FROM node:20-alpine AS builder

WORKDIR /app

# Copy package files first (better layer caching)
COPY package*.json ./
RUN npm ci

# Copy source
COPY tsconfig.json ./
COPY src ./src

# Compile TypeScript
RUN npm run build

# ---- Production stage ----
FROM node:20-alpine AS production

WORKDIR /app

# Install only production dependencies
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Copy compiled output from build stage
COPY --from=builder /app/dist ./dist

# Create uploads directory
RUN mkdir -p ./uploads && chown -R node:node ./uploads

# Use non-root user for security
USER node

# Expose port
EXPOSE 4000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:4000/health || exit 1

# Start
CMD ["node", "dist/index.js"]
```

### `backend/.dockerignore`

```
node_modules
dist
.env
uploads
*.log
.DS_Store
```

### `docker-compose.yml` (root level)

```yaml
# ============================================
# BrainBox — DOCKER COMPOSE
# ============================================

version: '3.9'

services:
  backend:
    build:
      context: ./backend
      dockerfile: Dockerfile
      target: production
    container_name: BrainBox_backend
    restart: unless-stopped
    ports:
      - "4000:4000"
    environment:
      NODE_ENV: production
      PORT: 4000
      # These will be read from .env file at root
      DATABASE_URL: ${DATABASE_URL}
      SUPABASE_URL: ${SUPABASE_URL}
      SUPABASE_SERVICE_KEY: ${SUPABASE_SERVICE_KEY}
      GROQ_API_KEY: ${GROQ_API_KEY}
      ANTHROPIC_API_KEY: ${ANTHROPIC_API_KEY}
      UPLOAD_DIR: /app/uploads
      FRONTEND_URL: ${FRONTEND_URL}
    volumes:
      # Persist uploads across container restarts
      - BrainBox_uploads:/app/uploads
    networks:
      - BrainBox_network
    healthcheck:
      test: ["CMD", "wget", "--spider", "-q", "http://localhost:4000/health"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 10s

networks:
  BrainBox_network:
    driver: bridge

volumes:
  BrainBox_uploads:
    driver: local
```

### `.env` (root level — for docker-compose)

```env
# Root .env — used by docker-compose
# Copy from .env.example and fill in values

DATABASE_URL=postgresql://postgres:PASSWORD@db.PROJECT.supabase.co:5432/postgres
SUPABASE_URL=https://PROJECT.supabase.co
SUPABASE_SERVICE_KEY=your_service_role_key
GROQ_API_KEY=gsk_your_groq_key
ANTHROPIC_API_KEY=sk-ant-your_key
FRONTEND_URL=http://localhost:3000
```

### Docker commands (add to README):

```bash
# Development mode (local node, no Docker)
cd backend && npm run dev

# Build and run with Docker
docker-compose up --build

# Run in background
docker-compose up -d

# View logs
docker-compose logs -f backend

# Stop
docker-compose down

# Stop and remove volumes (WARNING: deletes uploaded files)
docker-compose down -v

# Rebuild after code changes
docker-compose up --build --force-recreate
```

---

## 10. UI/UX DESIGN SYSTEM

> **This section is LAW. Every component must follow these specifications exactly. No deviations. No substitutions. No "I'll use Inter instead" — that is a violation.**

### 10.1 — Aesthetic Direction

**Theme:** Dark luxury vault — the feeling of an exclusive, private archive. Think Notion meets a Swiss vault. Refined, confident, functional. Nothing flashy. Every element earns its place.

**Mood keywords:** Midnight, amber, weight, precision, quiet confidence

**Differentiation:** The amber-gold accent on deep navy/charcoal creates a premium editorial feel — like a physical notebook with a gold bookmark ribbon. Every interaction is deliberate, smooth, and satisfying.

---

### 10.2 — Color Palette

```css
:root {
  /* Backgrounds */
  --color-bg:          #0C0E14;   /* deepest background — page bg */
  --color-surface:     #13161F;   /* cards, panels, modals */
  --color-surface-2:   #1A1E2A;   /* inputs, secondary surfaces */
  --color-surface-3:   #222737;   /* hover states, tertiary */

  /* Borders */
  --color-border:      #252A38;   /* default border */
  --color-border-2:    #2F3547;   /* stronger border, focused inputs */

  /* Accent */
  --color-accent:      #F0A500;   /* primary amber gold — buttons, highlights */
  --color-accent-hover:#D4920A;   /* darker amber on hover */
  --color-accent-muted:#F0A50020; /* very faint amber for bg tints */

  /* Text */
  --color-text:        #EDEAE4;   /* primary text */
  --color-text-2:      #A8A49D;   /* secondary/muted text */
  --color-text-3:      #6B6862;   /* very muted — timestamps, hints */

  /* Semantic */
  --color-success:     #22C55E;
  --color-error:       #EF4444;
  --color-warning:     #F59E0B;
  --color-info:        #3B82F6;

  /* Category colors */
  --color-links:       #60A5FA;   /* blue */
  --color-images:      #34D399;   /* emerald */
  --color-videos:      #A78BFA;   /* violet */
  --color-pdfs:        #F87171;   /* rose */
  --color-notes:       #FBBF24;   /* amber */
  --color-audio:       #F472B6;   /* pink */
}
```

---

### 10.3 — Typography

```css
/* Import in layout.tsx via next/font/google */

/* Display font — headings, titles, logo */
font-family: 'Syne', sans-serif;
/* Weights: 600 (semibold), 700 (bold), 800 (extrabold) */
/* Use for: page titles, card titles, modal headings, logo */

/* Body font — all other text */
font-family: 'Geist', sans-serif;
/* Weights: 400 (regular), 500 (medium), 600 (semibold) */
/* Use for: descriptions, labels, buttons, body copy */

/* Mono font — code snippets, raw URLs, technical content */
font-family: 'Geist Mono', monospace;
/* Use for: raw_content display, code notes, file paths */
```

**Type Scale:**

| Token         | Size | Weight | Use                      |
| ------------- | ---- | ------ | ------------------------ |
| `text-4xl`  | 36px | 800    | Page hero titles         |
| `text-3xl`  | 30px | 700    | Section headers          |
| `text-2xl`  | 24px | 700    | Modal titles             |
| `text-xl`   | 20px | 600    | Card titles              |
| `text-lg`   | 18px | 600    | Subheadings              |
| `text-base` | 16px | 400    | Body text                |
| `text-sm`   | 14px | 400    | Secondary text, labels   |
| `text-xs`   | 12px | 400    | Timestamps, badges, meta |

---

### 10.4 — Spacing System

Use Tailwind's default 4px base unit. Key spacing tokens:

| Token     | Value | Use                                   |
| --------- | ----- | ------------------------------------- |
| `p-2`   | 8px   | Tight padding (badges, small buttons) |
| `p-3`   | 12px  | Input padding, small card padding     |
| `p-4`   | 16px  | Standard card padding                 |
| `p-6`   | 24px  | Modal padding, section padding        |
| `p-8`   | 32px  | Page padding                          |
| `gap-3` | 12px  | Tight component gaps                  |
| `gap-4` | 16px  | Standard grid gap                     |
| `gap-6` | 24px  | Section gaps                          |

---

### 10.5 — Border Radius

| Token            | Value  | Use                    |
| ---------------- | ------ | ---------------------- |
| `rounded`      | 4px    | Tags, small badges     |
| `rounded-lg`   | 8px    | Buttons, inputs        |
| `rounded-xl`   | 12px   | Cards                  |
| `rounded-2xl`  | 16px   | Modals, panels         |
| `rounded-full` | 9999px | Avatars, category dots |

---

### 10.6 — Shadows & Elevation

```css
/* Card shadow */
box-shadow: 0 1px 3px rgba(0,0,0,0.4), 0 1px 2px rgba(0,0,0,0.5);

/* Card hover shadow */
box-shadow: 0 4px 16px rgba(0,0,0,0.5), 0 0 0 1px rgba(240,165,0,0.15);

/* Modal shadow */
box-shadow: 0 20px 60px rgba(0,0,0,0.7), 0 0 0 1px rgba(255,255,255,0.05);

/* Input focus ring */
box-shadow: 0 0 0 2px rgba(240,165,0,0.3);
```

---

### 10.7 — Motion & Animation

All animations use CSS transitions unless React Motion is available.

```css
/* Standard transition — use on all interactive elements */
transition: all 150ms ease;

/* Smooth transition — use on cards, modals */
transition: all 200ms cubic-bezier(0.4, 0, 0.2, 1);

/* Card hover */
transform: translateY(-2px);
transition: transform 200ms ease, box-shadow 200ms ease, border-color 200ms ease;

/* Page load stagger (apply via animation-delay on grid items) */
@keyframes fadeSlideUp {
  from { opacity: 0; transform: translateY(12px); }
  to   { opacity: 1; transform: translateY(0); }
}
animation: fadeSlideUp 300ms ease forwards;
animation-delay: calc(var(--index) * 50ms); /* stagger per card */

/* Modal backdrop */
@keyframes backdropFadeIn {
  from { opacity: 0; backdrop-filter: blur(0); }
  to   { opacity: 1; backdrop-filter: blur(8px); }
}

/* Modal content */
@keyframes modalSlideUp {
  from { opacity: 0; transform: scale(0.96) translateY(8px); }
  to   { opacity: 1; transform: scale(1) translateY(0); }
}

/* Toast entrance */
@keyframes toastSlideIn {
  from { opacity: 0; transform: translateX(16px); }
  to   { opacity: 1; transform: translateX(0); }
}
```

**Rules:**

- NEVER use animations > 400ms (feels sluggish)
- ALWAYS respect `prefers-reduced-motion` — wrap animations in `@media (prefers-reduced-motion: no-preference)`
- NO bouncing, NO spring physics, NO elastic easing — this is a professional tool, not a game

---

### 10.8 — Component Standards

#### Buttons

```css
/* Primary button */
background: var(--color-accent);
color: #000;
font-weight: 600;
border-radius: 8px;
padding: 10px 20px;
font-size: 14px;
transition: background 150ms ease, transform 100ms ease;

/* Hover */
background: var(--color-accent-hover);

/* Active (pressed) */
transform: scale(0.98);

/* Disabled */
opacity: 0.4;
cursor: not-allowed;

/* Secondary button */
background: var(--color-surface-2);
border: 1px solid var(--color-border);
color: var(--color-text);

/* Ghost/danger button */
background: rgba(239,68,68,0.1);
border: 1px solid rgba(239,68,68,0.2);
color: #EF4444;
```

#### Inputs & Textareas

```css
background: var(--color-surface-2);
border: 1px solid var(--color-border);
border-radius: 8px;
padding: 12px 16px;
color: var(--color-text);
font-size: 14px;
outline: none;
transition: border-color 150ms ease, box-shadow 150ms ease;

/* Focus */
border-color: var(--color-accent);
box-shadow: 0 0 0 3px rgba(240,165,0,0.15);

/* Placeholder */
color: var(--color-text-3);
```

#### Badges / Tags

```css
/* Tag */
background: var(--color-surface-3);
border: 1px solid var(--color-border);
color: var(--color-text-2);
border-radius: 4px;
padding: 2px 8px;
font-size: 12px;

/* Category badge */
background: var(--category-color-20%); /* e.g. rgba(52,211,153,0.15) for images */
color: var(--category-color);
border: 1px solid var(--category-color-30%);
```

#### Scrollbar (global)

```css
::-webkit-scrollbar { width: 6px; height: 6px; }
::-webkit-scrollbar-track { background: transparent; }
::-webkit-scrollbar-thumb { background: var(--color-border-2); border-radius: 3px; }
::-webkit-scrollbar-thumb:hover { background: var(--color-text-3); }
```

---

### 10.9 — Layout Rules

**Max content width:** `1280px` — centered with `mx-auto`
**Page horizontal padding:** `px-4` (mobile) → `px-6` (tablet) → `px-8` (desktop)
**Sidebar width:** `240px` fixed
**Header height:** `56px`
**Card minimum width:** `240px`
**Card grid gap:** `16px`

**Z-index scale:**

| Layer          | Z-index | Use             |
| -------------- | ------- | --------------- |
| Base           | 0       | Default         |
| Cards          | 1       | Hover state     |
| Header         | 10      | Sticky header   |
| Sidebar        | 20      | Desktop sidebar |
| Modal backdrop | 40      | Dark overlay    |
| Modal          | 50      | Modal content   |
| Toast          | 60      | Notifications   |
| Tooltip        | 70      | Tooltips        |

---

### 10.10 — Icons

Use `lucide-react` exclusively. Never use emoji as UI icons (emoji allowed only in empty states and illustrations).

**Icon sizes:**

- Navigation icons: `18px`
- Button icons: `14px`
- Category icons: `16px`
- Card meta icons: `12px`

**Category → Icon mapping:**

| Category | Icon           |
| -------- | -------------- |
| Links    | `Link2`      |
| Images   | `Image`      |
| Videos   | `Play`       |
| PDFs     | `FileText`   |
| Notes    | `StickyNote` |
| Audio    | `Music2`     |

---

## 11. PAGE & COMPONENT SPECIFICATIONS

### 11.1 — Header Component

```
┌──────────────────────────────────────────────────────────────────────┐
│  ◆ BrainBox        [         Search your vault...         ]  [Avatar]│
│  (logo + wordmark)  (full-width search bar, max 480px)               │
└──────────────────────────────────────────────────────────────────────┘
```

- Height: 56px
- Background: `rgba(13,14,20,0.85)` with `backdrop-filter: blur(12px)`
- Bottom border: `1px solid var(--color-border)`
- Sticky at top (`position: sticky; top: 0; z-index: 10`)
- Logo: `◆` symbol in amber + "BrainBox" in Syne 700
- Avatar: initials circle (first letter of email), 32px, amber bg, dark text
- Avatar dropdown: Profile, Settings (placeholder), Sign out

### 11.2 — Sidebar Component

```
┌──────────────┐
│ ALL ITEMS    │  ← active: amber left border + bg tint
│  156         │
├──────────────┤
│ 🔗 Links  47 │
│ 🖼 Images 31 │
│ 🎥 Videos 14 │
│ 📄 PDFs   22 │
│ 📝 Notes  28 │
│ 🎵 Audio  14 │
├──────────────┤
│ SUBCATEGORIES│  ← shows when category selected
│  Nature   12 │
│  Screenshots 8│
├──────────────┤
│ ─────────────│
│ 156 items    │
│ 847 MB used  │
└──────────────┘
```

- Active state: amber `2px` left border + `var(--color-accent-muted)` background
- Each row: 36px height, `px-3`, `rounded-lg` (minus the left border)
- Category count: `text-xs text-text-3` right-aligned

### 11.3 — Upload Input Component (Detailed)

```
┌─────────────────────────────────────────────────────────────────┐
│                                                                 │  ← border: dashed, 2px
│  Paste a link, type a note, or drop any file here...           │
│                                                                 │
│  [🔗] [📝] [🖼] [🎥] [📄] [🎵]        [↑ Upload]  [Save →]  │
└─────────────────────────────────────────────────────────────────┘
                                              ↑ 36px height buttons
        Status bar appears here when loading:
        ████████░░░░░░░░░░░░  Analyzing with AI...
```

- Outer wrapper: `rounded-2xl` border
- Textarea: 3 rows default, resizable vertically only, max 8 rows
- Type icons: 20px, colored, non-interactive (visual only)
- Upload button: ghost style, opens file picker
- Save button: primary amber
- Progress bar: thin (3px), amber, animated shimmer, appears between textarea and button row

### 11.4 — Item Card Component (Detailed)

Card states:

```
DEFAULT:                        HOVER:
┌─────────────────────┐         ┌─────────────────────┐  ← Y: -2px
│ [thumbnail area]    │         │ [thumbnail area]    │  ← border: amber glow
├─────────────────────┤         ├─────────────────────┤
│ • Nature Photography│         │ • Nature Photography│
│                     │         │                     │
│ Purple wildflowers  │         │ Purple wildflowers  │
│ in morning light    │         │ in morning light    │
│                     │         │                     │
│ A photo of purple…  │         │ A photo of purple…  │
│                     │         │                     │
│ [flower][nature]  2h│         │ [flower][nature]  2h│
└─────────────────────┘         └─────────────────────┘
```

### 11.5 — Empty States

**No items in vault:**

```
        ◆
   
   Your vault is empty

   Everything you save will appear here.
   Paste a link, drop a file, or type a note above.

   [Start saving →]   ← amber button, scrolls to upload input
```

**Category empty:**

```
   No [Images] yet

   Drop your first image above and it will
   appear here automatically.
```

**Search no results:**

```
   No results for "xyzabc"

   Try a different keyword, or your item
   might not be saved yet.

   [Clear search]
```

### 11.6 — Item Modal (Detailed Layout)

```
┌────────────────────────────────────────────────────────┐
│ Images → Nature Photography              [×]           │
│ Saved 2 hours ago · June 5, 2026                       │
├────────────────────────────────────────────────────────┤
│                                                        │
│              [PREVIEW AREA — 320px max height]         │
│                                                        │
├────────────────────────────────────────────────────────┤
│ Purple wildflowers in morning light                    │  ← Syne 700, text-xl
│                                                        │
│ A close-up photograph of purple wildflowers captured   │  ← Geist 400, text-sm
│ during the golden hour. The shallow depth of field     │
│ creates a soft bokeh background...                     │
│                                                        │
│ [#flower] [#nature] [#purple] [#macro] [#wildflower]  │
│                                                        │
├────────────────────────────────────────────────────────┤
│ [↗ Open] [📋 Copy] [✏ Edit tags]         [🗑 Delete]  │
└────────────────────────────────────────────────────────┘
```

Modal sizing: `max-w-xl`, centered, `max-h-[90vh]`, scrollable content.

---

## 12. AUTH FLOW

### Sequence

```
User visits /dashboard
      ↓
Check Supabase session (client-side)
      ↓
  Session exists?
  YES → render dashboard
  NO  → redirect to /login
      ↓
User logs in → Supabase returns session
      ↓
Session stored in Supabase client (localStorage internally)
      ↓
Redirect to /dashboard
      ↓
All API calls include: Authorization: Bearer <access_token>
      ↓
Backend middleware:
  - Extracts token from header
  - Calls supabase.auth.getUser(token)
  - Sets req.userId = user.id
  - Calls next()
      ↓
All DB queries filter by user_id = req.userId
```

### Auth Middleware (`backend/src/middleware/auth.ts`)

```typescript
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_KEY!
);

export async function authenticate(req, res, next) {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'Missing token' });

  const { data: { user }, error } = await supabase.auth.getUser(token);
  if (error || !user) return res.status(401).json({ error: 'Invalid token' });

  req.userId = user.id;
  next();
}
```

### Frontend Auth Hook (`frontend/hooks/useAuth.ts`)

```typescript
export function useAuth() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      setLoading(false);
      if (!session) router.replace('/login');
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, session) => {
      setUser(session?.user ?? null);
      if (!session) router.replace('/login');
    });

    return () => subscription.unsubscribe();
  }, []);

  return { user, loading };
}
```

---

## 13. SEARCH ARCHITECTURE

### Backend Search Handler

```typescript
// GET /api/search?q=flower
async function searchHandler(req, res) {
  const { q, limit = 40 } = req.query;
  const userId = req.userId;

  if (!q?.trim()) return res.json({ items: [], total: 0 });

  // Run in parallel
  const [keywordResults, semanticResults] = await Promise.allSettled([
    runKeywordSearch(userId, q, limit),
    runSemanticSearch(userId, q, limit)
  ]);

  // Extract results, handle failures gracefully
  const kw = keywordResults.status === 'fulfilled' ? keywordResults.value : [];
  const sm = semanticResults.status === 'fulfilled' ? semanticResults.value : [];

  // Merge + deduplicate
  const seen = new Set();
  const merged = [];

  for (const item of kw) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      merged.push({ ...item, match_type: 'keyword' });
    }
  }

  for (const item of sm) {
    if (!seen.has(item.id) && item.similarity >= 0.65) {
      seen.add(item.id);
      merged.push({ ...item, match_type: 'semantic' });
    }
  }

  return res.json({
    items: merged,
    query: q,
    keyword_count: kw.length,
    semantic_count: merged.filter(i => i.match_type === 'semantic').length,
    total: merged.length
  });
}

async function runKeywordSearch(userId, query, limit) {
  const { rows } = await pool.query(
    `SELECT id, user_id, type, category, subcategory, title, description,
            tags, raw_content, file_url, metadata, created_at,
            ts_rank(
              to_tsvector('english', COALESCE(title,'') || ' ' || COALESCE(description,'') || ' ' || COALESCE(array_to_string(tags,' '),'') || ' ' || COALESCE(extracted_text,'')),
              plainto_tsquery('english', $2)
            ) AS rank
     FROM items
     WHERE user_id = $1
       AND to_tsvector('english', COALESCE(title,'') || ' ' || COALESCE(description,'') || ' ' || COALESCE(array_to_string(tags,' '),'') || ' ' || COALESCE(extracted_text,''))
           @@ plainto_tsquery('english', $2)
     ORDER BY rank DESC
     LIMIT $3`,
    [userId, query, limit]
  );
  return rows;
}

async function runSemanticSearch(userId, query, limit) {
  const embedding = await generateEmbedding(query);
  if (!embedding) return []; // graceful degradation

  const { rows } = await pool.query(
    `SELECT id, user_id, type, category, subcategory, title, description,
            tags, raw_content, file_url, metadata, created_at,
            1 - (embedding <=> $2::vector) AS similarity
     FROM items
     WHERE user_id = $1 AND embedding IS NOT NULL
     ORDER BY embedding <=> $2::vector
     LIMIT $3`,
    [userId, JSON.stringify(embedding), limit]
  );
  return rows;
}
```

---

## 14. ERROR HANDLING STANDARDS

### Backend

- **All async route handlers** must use `express-async-errors` (already installed) — no try/catch in routes
- **Global error middleware** in `src/index.ts`:

```typescript
app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
  console.error(`[${new Date().toISOString()}] ERROR:`, err.message, err.stack);
  
  // Multer errors
  if (err.message.includes('File too large')) {
    return res.status(400).json({ error: 'File exceeds 50MB limit' });
  }
  if (err.message.includes('not allowed')) {
    return res.status(400).json({ error: 'File type not supported' });
  }
  
  // AI errors — don't expose internal details
  if (err.message.includes('Groq') || err.message.includes('Anthropic')) {
    return res.status(503).json({ error: 'AI service temporarily unavailable' });
  }
  
  // Generic
  res.status(500).json({ error: 'Something went wrong. Please try again.' });
});
```

- **Never** expose stack traces, internal error messages, or AI provider errors to the client
- **Always** log errors server-side with timestamps
- **AI failures** → fallback to manual categorization, still save the item

### Frontend

- Every `api.ts` call wrapped in try/catch
- Errors → trigger toast notification
- Network errors → "Check your connection and try again"
- 401 errors → redirect to login
- 500 errors → "Something went wrong on our end. Please try again."
- Loading states for every async operation — never show a blank UI

---

## 15. CODE QUALITY STANDARDS

### TypeScript

- `strict: true` in tsconfig — no exceptions
- No `any` types unless absolutely unavoidable, must be commented
- All function parameters and return types explicitly typed
- Interfaces over type aliases for object shapes
- Enums for fixed value sets (item types, categories)

### Naming Conventions

| Thing         | Convention       | Example                     |
| ------------- | ---------------- | --------------------------- |
| Files         | `camelCase.ts` | `uploadInput.tsx`         |
| Components    | `PascalCase`   | `UploadInput`             |
| Functions     | `camelCase`    | `generateEmbedding`       |
| Constants     | `UPPER_SNAKE`  | `MAX_FILE_SIZE`           |
| CSS variables | `--kebab-case` | `--color-accent`          |
| DB columns    | `snake_case`   | `user_id`, `created_at` |
| API routes    | `/kebab-case`  | `/api/items`              |

### File Organization

- One component per file
- Co-locate types with where they're used; shared types in `/types/index.ts`
- No business logic in components — use hooks and services
- All API calls go through `lib/api.ts` — never call fetch/axios directly in components

### Comments

- Complex logic: explain WHY, not WHAT
- All exported functions: JSDoc comment with `@param` and `@returns`
- TODO comments must include: `// TODO: [description] — [date]`

---

## 16. BUILD & RUN INSTRUCTIONS

### Prerequisites

```bash
# Verify Node.js version (must be 20+)
node --version   # v20.x.x

# Verify npm (must be 10+)
npm --version    # 10.x.x

# Verify Docker (if using containers)
docker --version
docker-compose --version
```

### Step 1 — Clone and setup

```bash
git clone <repo>
cd BrainBox
cp .env.example .env
# Fill in .env with your credentials
```

### Step 2 — Supabase setup

1. Create project at supabase.com
2. Go to Database → Extensions → enable `vector`
3. Go to SQL Editor → paste and run `backend/src/db/schema.sql`
4. Go to Settings → API → copy URL, anon key, service_role key
5. Go to Settings → Database → copy Connection String (URI)

### Step 3A — Run without Docker (development)

```bash
# Terminal 1 — Backend
cd backend
npm install
cp .env.example .env  # fill in values
npm run dev
# ✓ BrainBox backend running on http://localhost:4000

# Terminal 2 — Frontend
cd frontend
npm install
cp .env.example .env.local  # fill in values
npm run dev
# ✓ Next.js running on http://localhost:3000
```

### Step 3B — Run with Docker (backend containerized)

```bash
# From root — build and start backend container
docker-compose up --build

# Frontend still runs locally (hot reload for development)
cd frontend && npm run dev
```

### Step 4 — Verify

```bash
# Check backend health
curl http://localhost:4000/health
# → {"status":"ok","timestamp":"...","version":"1.0.0"}

# Open browser
open http://localhost:3000
# → Should redirect to /login
```

### Step 5 — First run

1. Go to `http://localhost:3000/signup`
2. Create account with any email/password
3. Check email for confirmation link — click it
4. Log in at `/login`
5. Paste `https://github.com` in the upload input
6. Click Save — wait 3-5 seconds
7. Card should appear with AI-generated title, description, tags
8. Search "github" — card should appear in results

---

## FINAL NOTES FOR AGENTS

1. **Build in order:** DB schema → Backend services → Backend routes → Frontend auth → Frontend dashboard → Frontend search
2. **Test each layer** before moving to the next
3. **Never hardcode** API keys, user IDs, or file paths
4. **Always handle** the case where AI services are unavailable (graceful degradation)
5. **The UI must match** the design system exactly — color, font, spacing are not suggestions
6. **Every file** in the repository structure must exist — don't skip files
7. **TypeScript errors are build failures** — zero tolerance for `tsc` errors
8. **Re-read this document** before making any architectural decision

---

*AGENT_INSTRUCTIONS.md — BrainBox v1.0 — Last updated: June 2026*
*This document supersedes all other documentation.*
