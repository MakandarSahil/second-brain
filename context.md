# BrainBox — Project Context for AI Agents

## What is BrainBox?

BrainBox is a **personal second-brain / digital vault** web application. Users can dump any kind of daily-use data — links, images, videos, PDFs, text notes, audio — into a single input box. The system automatically categorizes it, tags it using AI, stores it, and makes it searchable via both keyword and semantic (AI-powered) search.

Think of it as a  **supercharged personal WhatsApp saved messages** , but organized, beautiful, and intelligent.

---

## Problem Being Solved

People save things across WhatsApp chats, browser bookmarks, phone notes, Google Drive, and email drafts — all scattered. BrainBox is one place to throw anything and find it later, even with vague queries like "that flower photo" or "the article about React performance".

---

## Users

* **Multi-user** platform — each user has their own account and private vault
* Auth is handled via **Supabase Auth** (JWT-based)
* Every item in the DB is scoped to `user_id` — users never see each other's data

---

## Tech Stack

| Layer                          | Technology                                               |
| ------------------------------ | -------------------------------------------------------- |
| Frontend                       | Next.js 14 (App Router, TypeScript)                      |
| Backend                        | Node.js + Express (TypeScript)                           |
| Database                       | PostgreSQL via Supabase (pgvector enabled)               |
| File Storage                   | Local disk `/backend/uploads/`(dev mode)               |
| AI — Categorization & Tagging | Anthropic Claude API (`claude-sonnet-4-20250514`)      |
| AI — Image/PDF Understanding  | Claude Vision (multimodal)                               |
| AI — Embeddings               | Voyage AI or OpenAI `text-embedding-3-small`           |
| Search                         | PostgreSQL full-text search + pgvector cosine similarity |
| Auth                           | Supabase Auth                                            |
| Styling                        | Tailwind CSS + custom design system                      |

---

## Repository Structure

```
BrainBox/
├── context.md                  ← YOU ARE HERE
├── .env.example
│
├── frontend/                   ← Next.js 14 App
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── page.tsx            ← redirect to /dashboard or /login
│   │   ├── (auth)/
│   │   │   ├── login/page.tsx
│   │   │   └── signup/page.tsx
│   │   ├── dashboard/
│   │   │   └── page.tsx        ← main vault grid view
│   │   ├── search/
│   │   │   └── page.tsx        ← global search results
│   │   └── category/
│   │       └── [slug]/page.tsx ← browse by category
│   ├── components/
│   │   ├── UploadInput.tsx     ← the single magic input
│   │   ├── ItemCard.tsx        ← card for each saved item
│   │   ├── CategorySidebar.tsx
│   │   ├── SearchBar.tsx
│   │   └── ItemModal.tsx       ← full item detail view
│   ├── lib/
│   │   ├── supabase.ts         ← supabase client (auth)
│   │   └── api.ts              ← axios instance pointing to backend
│   ├── types/index.ts
│   ├── tailwind.config.ts
│   └── package.json
│
├── backend/                    ← Node.js + Express API
│   ├── src/
│   │   ├── index.ts            ← Express app entry
│   │   ├── routes/
│   │   │   ├── upload.ts       ← POST /api/upload
│   │   │   ├── items.ts        ← GET /api/items, DELETE, PATCH
│   │   │   ├── search.ts       ← GET /api/search?q=...
│   │   │   └── categories.ts   ← GET /api/categories
│   │   ├── services/
│   │   │   ├── ai.ts           ← Claude API calls (categorize, tag, describe)
│   │   │   ├── embeddings.ts   ← generate + store vector embeddings
│   │   │   ├── storage.ts      ← local disk file save/retrieve
│   │   │   └── detector.ts     ← detect content type from input
│   │   ├── middleware/
│   │   │   ├── auth.ts         ← verify Supabase JWT on every request
│   │   │   └── upload.ts       ← multer config for file uploads
│   │   ├── db/
│   │   │   ├── client.ts       ← pg Pool instance
│   │   │   └── schema.sql      ← full DB schema (run once)
│   │   └── types/index.ts
│   ├── uploads/                ← local file storage (gitignored)
│   └── package.json
│
└── supabase/
    └── migrations/
        └── 001_init.sql        ← pgvector + tables setup
```

---

## Database Schema

### Table: `items`

| Column          | Type                    | Description                                             |
| --------------- | ----------------------- | ------------------------------------------------------- |
| `id`          | UUID (PK)               | Unique item ID                                          |
| `user_id`     | UUID (FK → auth.users) | Owner                                                   |
| `type`        | ENUM                    | `link`,`image`,`video`,`pdf`,`note`,`audio` |
| `category`    | TEXT                    | Fixed category (e.g. "Images")                          |
| `subcategory` | TEXT                    | AI-generated sub-category (e.g. "Nature")               |
| `title`       | TEXT                    | AI-generated or user-provided title                     |
| `description` | TEXT                    | AI-generated description of content                     |
| `tags`        | TEXT[]                  | AI-extracted tags array                                 |
| `raw_content` | TEXT                    | Original text/URL or extracted text from file           |
| `file_path`   | TEXT                    | Relative path to file on disk (nullable)                |
| `file_url`    | TEXT                    | Accessible URL for file (nullable)                      |
| `metadata`    | JSONB                   | Extra info (file size, dimensions, duration, etc.)      |
| `embedding`   | vector(1536)            | Semantic embedding for similarity search                |
| `created_at`  | TIMESTAMPTZ             | Creation timestamp                                      |
| `updated_at`  | TIMESTAMPTZ             | Last update timestamp                                   |

### Table: `categories` (materialized or view)

Dynamically derived from `items` grouped by `category` and `subcategory`.

---

## Core Flow: Upload Pipeline

```
1. User input arrives (text paste / file upload / URL)
         ↓
2. detector.ts → determines: link | image | video | pdf | note | audio
         ↓
3. storage.ts → saves file to disk (if file), returns file_path
         ↓
4. ai.ts → sends to Claude:
     - For text/links: raw content
     - For images: base64 image (vision)
     - For PDFs: extracted text
     - For audio/video: metadata + filename heuristics (full transcription is v2)
   Claude returns JSON: { category, subcategory, title, description, tags }
         ↓
5. embeddings.ts → generates vector embedding of (title + description + tags)
         ↓
6. db/client.ts → INSERT into items table with all data + embedding
         ↓
7. Response → 201 with created item
```

---

## Search Pipeline

```
User types query (e.g. "flower")
         ↓
backend/routes/search.ts receives GET /api/search?q=flower
         ↓
Two queries run in PARALLEL:
  A. Full-text search:
     SELECT * FROM items
     WHERE user_id = $1
     AND to_tsvector(title || ' ' || description || ' ' || tags::text)
         @@ plainto_tsquery($2)

  B. Semantic search:
     Generate embedding for "flower"
     SELECT *, embedding <=> $queryEmbedding AS distance
     FROM items
     WHERE user_id = $1
     ORDER BY distance ASC
     LIMIT 20
         ↓
Results merged, deduplicated, ranked by combined score
         ↓
Return to frontend
```

---

## AI Prompting Strategy

### Categorization Prompt (sent to Claude)

```
You are a personal data organizer. Given the following content, return ONLY valid JSON with no explanation.

Fixed categories (pick exactly one): Links, Images, Videos, PDFs, Notes, Audio

Return:
{
  "category": "<fixed category>",
  "subcategory": "<specific sub-category you invent based on content>",
  "title": "<short descriptive title, max 60 chars>",
  "description": "<2-3 sentence description of what this content is about>",
  "tags": ["tag1", "tag2", "tag3", ...] // 5-10 relevant tags
}

Content type: <type>
Content: <raw_content or image>
```

---

## Environment Variables

```env
# Backend
PORT=4000
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_SERVICE_KEY=your_service_role_key   # bypasses RLS for backend ops
ANTHROPIC_API_KEY=sk-ant-...
OPENAI_API_KEY=sk-...                        # for embeddings (text-embedding-3-small)
UPLOAD_DIR=./uploads
FRONTEND_URL=http://localhost:3000

# Frontend
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
NEXT_PUBLIC_API_URL=http://localhost:4000
```

---

## Auth Flow

1. User signs up / logs in via **Supabase Auth** on the frontend
2. Supabase returns a **JWT access token**
3. Frontend attaches token to every backend request: `Authorization: Bearer <token>`
4. Backend `auth.ts` middleware verifies the JWT using `SUPABASE_SERVICE_KEY`
5. `req.userId` is set on every authenticated request
6. All DB queries include `WHERE user_id = req.userId`

---

## Fixed Category → File Type Mapping

| Input                          | Detected As | Fixed Category |
| ------------------------------ | ----------- | -------------- |
| URL (youtube.com, vimeo)       | link/video  | Videos         |
| URL (any other)                | link        | Links          |
| .jpg, .jpeg, .png, .gif, .webp | image       | Images         |
| .mp4, .mov, .avi, .webm        | video       | Videos         |
| .pdf                           | pdf         | PDFs           |
| .mp3, .wav, .m4a, .ogg         | audio       | Audio          |
| Plain text (no file, no URL)   | note        | Notes          |

---

## Design System (Frontend)

* **Aesthetic** : Dark luxury vault — deep navy/charcoal backgrounds, warm amber/gold accents, refined typography
* **Font** : Display — `Playfair Display`; Body — `DM Sans`
* **Colors** :
* Background: `#0D0F14`
* Surface: `#161A24`
* Accent: `#F5A623` (amber gold)
* Text primary: `#F0EDE8`
* Text muted: `#6B7280`
* **Cards** : Glass-morphism style with subtle borders
* **Animations** : Smooth fade-in on load, hover lift on cards

---

## Key Decisions & Rationale

| Decision                                       | Reason                                                            |
| ---------------------------------------------- | ----------------------------------------------------------------- |
| Local disk storage for files                   | Dev simplicity; swap `storage.ts`for S3/Cloudinary in prod      |
| Claude for categorization                      | Handles all content types including images natively (vision)      |
| pgvector for semantic search                   | No external vector DB needed; Supabase supports it out of the box |
| Supabase Auth only (not full Supabase backend) | We want Node.js control over business logic                       |
| Fixed + AI sub-categories                      | Predictable top-level structure + flexible AI-driven depth        |

---

## What is NOT in v1 (Future Work)

* Video transcription (Whisper API)
* Browser extension for one-click save
* Mobile app
* Sharing items with other users
* Collections / manual folders
* OCR for scanned PDFs
* Reminders / re-surface items

---

## Running the Project

See `README.md` for full step-by-step setup instructions.

Quick start:

```bash
# Terminal 1 — Backend
cd backend && npm install && npm run dev

# Terminal 2 — Frontend
cd frontend && npm install && npm run dev
```

Backend runs on: `http://localhost:4000`
Frontend runs on: `http://localhost:3000`

---

*This context.md is the single source of truth for any AI agent working on this codebase. Always read this first before making any changes.*
