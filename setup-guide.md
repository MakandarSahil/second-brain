# BrainBox — Complete Setup & Implementation Guide

> Every file, every command, from zero to running. Follow in order.

---

## Prerequisites

Install these before anything else:

| Tool    | Version | Install                       |
| ------- | ------- | ----------------------------- |
| Node.js | v20+    | https://nodejs.org            |
| npm     | v10+    | comes with Node               |
| Git     | any     | https://git-scm.com           |
| VS Code | any     | https://code.visualstudio.com |

You also need accounts on:

* **Supabase** → https://supabase.com (free tier is fine)
* **Anthropic** → https://console.anthropic.com (Claude API key)
* **OpenAI** → https://platform.openai.com (for embeddings — `text-embedding-3-small` is very cheap)

---

## Phase 1 — Project Scaffolding

### Step 1.1 — Create the root folder

```bash
mkdir BrainBox
cd BrainBox
```

### Step 1.2 — Create the folder structure

```bash
# Backend folders
mkdir -p backend/src/routes
mkdir -p backend/src/services
mkdir -p backend/src/middleware
mkdir -p backend/src/db
mkdir -p backend/src/types
mkdir -p backend/uploads

# Frontend folders
mkdir -p frontend/app/\(auth\)/login
mkdir -p frontend/app/\(auth\)/signup
mkdir -p frontend/app/dashboard
mkdir -p frontend/app/search
mkdir -p "frontend/app/category/[slug]"
mkdir -p frontend/components
mkdir -p frontend/lib
mkdir -p frontend/types

# Supabase migration folder
mkdir -p supabase/migrations
```

### Step 1.3 — Copy context.md to root

```bash
# Copy the context.md file you received into BrainBox/context.md
```

---

## Phase 2 — Supabase Setup

### Step 2.1 — Create a Supabase project

1. Go to https://supabase.com → **New Project**
2. Name it `BrainBox`
3. Set a strong database password — **save it**
4. Choose a region close to you (e.g. `ap-south-1` for India)
5. Wait ~2 minutes for provisioning

### Step 2.2 — Enable pgvector extension

1. In your Supabase dashboard → **Database** → **Extensions**
2. Search for `vector`
3. Click **Enable**

### Step 2.3 — Run the database schema

1. Go to **SQL Editor** in Supabase dashboard
2. Click **New query**
3. Paste and run the following SQL:

```sql
-- Enable pgvector
create extension if not exists vector;

-- Items table
create table public.items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  type text not null check (type in ('link', 'image', 'video', 'pdf', 'note', 'audio')),
  category text not null,
  subcategory text,
  title text not null,
  description text,
  tags text[] default '{}',
  raw_content text,
  file_path text,
  file_url text,
  metadata jsonb default '{}',
  embedding vector(1536),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Row Level Security
alter table public.items enable row level security;

-- Users can only see their own items
create policy "Users see own items" on public.items
  for all using (auth.uid() = user_id);

-- Full-text search index
create index items_fts_idx on public.items
  using gin(to_tsvector('english', coalesce(title,'') || ' ' || coalesce(description,'') || ' ' || coalesce(array_to_string(tags, ' '), '')));

-- Vector similarity search index
create index items_embedding_idx on public.items
  using ivfflat (embedding vector_cosine_ops)
  with (lists = 100);

-- Updated_at trigger
create or replace function update_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger items_updated_at
  before update on public.items
  for each row execute function update_updated_at();
```

4. Click **Run** — you should see "Success"

### Step 2.4 — Get your Supabase credentials

Go to **Settings → API** in the Supabase dashboard. Note down:

* **Project URL** → looks like `https://abcdefgh.supabase.co`
* **anon public key** → long JWT string starting with `eyJ...`
* **service_role key** → another long JWT (keep this secret — server-side only)

---

## Phase 3 — Backend (Node.js + Express)

### Step 3.1 — Initialize backend

```bash
cd backend
npm init -y
```

### Step 3.2 — Install backend dependencies

```bash
npm install express cors dotenv multer pg @supabase/supabase-js \
  @anthropic-ai/sdk openai uuid axios form-data pdf-parse \
  express-async-errors

npm install -D typescript ts-node-dev @types/express @types/cors \
  @types/multer @types/pg @types/uuid @types/node nodemon
```

### Step 3.3 — Create `backend/tsconfig.json`

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "commonjs",
    "lib": ["ES2020"],
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist"]
}
```

### Step 3.4 — Update `backend/package.json` scripts section

```json
{
  "scripts": {
    "dev": "ts-node-dev --respawn --transpile-only src/index.ts",
    "build": "tsc",
    "start": "node dist/index.js"
  }
}
```

### Step 3.5 — Create `backend/.env`

```env
PORT=4000
SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_SERVICE_KEY=your_service_role_key_here
ANTHROPIC_API_KEY=sk-ant-your_key_here
OPENAI_API_KEY=sk-your_openai_key_here
UPLOAD_DIR=./uploads
FRONTEND_URL=http://localhost:3000
```

---

### Step 3.6 — Create all backend files

#### `backend/src/types/index.ts`

```typescript
export type ItemType = 'link' | 'image' | 'video' | 'pdf' | 'note' | 'audio';

export interface Item {
  id: string;
  user_id: string;
  type: ItemType;
  category: string;
  subcategory: string | null;
  title: string;
  description: string | null;
  tags: string[];
  raw_content: string | null;
  file_path: string | null;
  file_url: string | null;
  metadata: Record<string, any>;
  embedding?: number[];
  created_at: string;
  updated_at: string;
}

export interface AIAnalysisResult {
  category: string;
  subcategory: string;
  title: string;
  description: string;
  tags: string[];
}

export interface AuthenticatedRequest extends Express.Request {
  userId?: string;
}
```

---

#### `backend/src/db/client.ts`

```typescript
import { Pool } from 'pg';
import dotenv from 'dotenv';
dotenv.config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  // If no DATABASE_URL, Supabase provides individual params:
  // host: process.env.DB_HOST,
  // port: Number(process.env.DB_PORT),
  // database: process.env.DB_NAME,
  // user: process.env.DB_USER,
  // password: process.env.DB_PASSWORD,
  ssl: { rejectUnauthorized: false }
});

export default pool;
```

> **Note:** In Supabase dashboard → Settings → Database → Connection string → URI.
> Copy it and add as `DATABASE_URL` in your `.env`. It looks like:
> `postgresql://postgres:[password]@db.[project].supabase.co:5432/postgres`

---

#### `backend/src/services/detector.ts`

```typescript
import { ItemType } from '../types';

const VIDEO_DOMAINS = ['youtube.com', 'youtu.be', 'vimeo.com', 'dailymotion.com'];
const IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg', '.bmp'];
const VIDEO_EXTENSIONS = ['.mp4', '.mov', '.avi', '.webm', '.mkv'];
const AUDIO_EXTENSIONS = ['.mp3', '.wav', '.m4a', '.ogg', '.flac', '.aac'];
const PDF_EXTENSION = '.pdf';

export function detectTypeFromMimetype(mimetype: string): ItemType {
  if (mimetype.startsWith('image/')) return 'image';
  if (mimetype.startsWith('video/')) return 'video';
  if (mimetype.startsWith('audio/')) return 'audio';
  if (mimetype === 'application/pdf') return 'pdf';
  return 'note';
}

export function detectTypeFromText(text: string): ItemType {
  const trimmed = text.trim();
  
  // Check if it's a URL
  try {
    const url = new URL(trimmed);
    const hostname = url.hostname.toLowerCase();
    const pathname = url.pathname.toLowerCase();
  
    // Check for video platforms
    if (VIDEO_DOMAINS.some(d => hostname.includes(d))) return 'video';
  
    // Check for file extensions in URL
    const ext = getExtension(pathname);
    if (IMAGE_EXTENSIONS.includes(ext)) return 'image';
    if (VIDEO_EXTENSIONS.includes(ext)) return 'video';
    if (AUDIO_EXTENSIONS.includes(ext)) return 'audio';
    if (ext === PDF_EXTENSION) return 'pdf';
  
    return 'link';
  } catch {
    // Not a URL — it's a note
    return 'note';
  }
}

export function detectTypeFromFilename(filename: string): ItemType {
  const ext = getExtension(filename.toLowerCase());
  if (IMAGE_EXTENSIONS.includes(ext)) return 'image';
  if (VIDEO_EXTENSIONS.includes(ext)) return 'video';
  if (AUDIO_EXTENSIONS.includes(ext)) return 'audio';
  if (ext === PDF_EXTENSION) return 'pdf';
  return 'note';
}

function getExtension(filename: string): string {
  const lastDot = filename.lastIndexOf('.');
  return lastDot === -1 ? '' : filename.substring(lastDot);
}
```

---

#### `backend/src/services/storage.ts`

```typescript
import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';

const UPLOAD_DIR = process.env.UPLOAD_DIR || './uploads';

// Ensure upload directory exists
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

export async function saveFile(
  buffer: Buffer,
  originalName: string,
  userId: string
): Promise<{ filePath: string; fileUrl: string }> {
  const ext = path.extname(originalName);
  const filename = `${userId}/${uuidv4()}${ext}`;
  const fullPath = path.join(UPLOAD_DIR, filename);
  
  // Create user directory if it doesn't exist
  const userDir = path.join(UPLOAD_DIR, userId);
  if (!fs.existsSync(userDir)) {
    fs.mkdirSync(userDir, { recursive: true });
  }
  
  fs.writeFileSync(fullPath, buffer);
  
  return {
    filePath: fullPath,
    fileUrl: `/api/files/${filename}` // served by Express static or a route
  };
}

export async function deleteFile(filePath: string): Promise<void> {
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
}

export function readFileAsBase64(filePath: string): string {
  const buffer = fs.readFileSync(filePath);
  return buffer.toString('base64');
}
```

---

#### `backend/src/services/ai.ts`

```typescript
import Anthropic from '@anthropic-ai/sdk';
import { AIAnalysisResult, ItemType } from '../types';
import fs from 'fs';

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY!
});

const SYSTEM_PROMPT = `You are a personal data organizer AI. When given content, you analyze it and return ONLY valid JSON with no explanation, no markdown, no code blocks — just raw JSON.

Fixed categories (pick EXACTLY one):
- "Links" → for URLs and web links
- "Images" → for photos, illustrations, screenshots
- "Videos" → for video content or video links
- "PDFs" → for documents, reports, books
- "Notes" → for text, ideas, reminders, code snippets
- "Audio" → for music, podcasts, voice notes

You must return this exact structure:
{
  "category": "<one of the fixed categories above>",
  "subcategory": "<specific sub-category you invent, 1-3 words, e.g. Nature, Recipe, Invoice, Tutorial>",
  "title": "<descriptive title, max 60 characters>",
  "description": "<2-3 sentences describing what this content is about>",
  "tags": ["tag1", "tag2", "tag3", "tag4", "tag5"]
}

Tags should be specific, searchable keywords (5-8 tags). Think about what the user might search for later.`;

export async function analyzeContent(
  type: ItemType,
  rawContent: string,
  filePath?: string
): Promise<AIAnalysisResult> {
  let messageContent: Anthropic.MessageParam['content'];

  if (type === 'image' && filePath && fs.existsSync(filePath)) {
    // Vision call for images
    const imageBuffer = fs.readFileSync(filePath);
    const base64Image = imageBuffer.toString('base64');
    const ext = filePath.split('.').pop()?.toLowerCase() || 'jpeg';
    const mediaType = ext === 'png' ? 'image/png' 
      : ext === 'gif' ? 'image/gif'
      : ext === 'webp' ? 'image/webp'
      : 'image/jpeg';

    messageContent = [
      {
        type: 'image',
        source: {
          type: 'base64',
          media_type: mediaType as any,
          data: base64Image
        }
      },
      {
        type: 'text',
        text: `Content type: image\nAnalyze this image and return the JSON.`
      }
    ];
  } else {
    messageContent = `Content type: ${type}\nContent: ${rawContent.substring(0, 3000)}`; // truncate to avoid token limits
  }

  const response = await client.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 500,
    system: SYSTEM_PROMPT,
    messages: [{ role: 'user', content: messageContent }]
  });

  const text = response.content[0].type === 'text' ? response.content[0].text : '';
  
  try {
    // Strip any accidental markdown
    const clean = text.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(clean);
    return parsed as AIAnalysisResult;
  } catch (err) {
    console.error('Failed to parse AI response:', text);
    // Fallback
    return {
      category: getCategoryFromType(type),
      subcategory: 'General',
      title: rawContent.substring(0, 60) || 'Untitled',
      description: rawContent.substring(0, 200) || '',
      tags: [type]
    };
  }
}

function getCategoryFromType(type: ItemType): string {
  const map: Record<ItemType, string> = {
    link: 'Links',
    image: 'Images',
    video: 'Videos',
    pdf: 'PDFs',
    note: 'Notes',
    audio: 'Audio'
  };
  return map[type];
}
```

---

#### `backend/src/services/embeddings.ts`

```typescript
import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY!
});

export async function generateEmbedding(text: string): Promise<number[]> {
  const response = await openai.embeddings.create({
    model: 'text-embedding-3-small',
    input: text.substring(0, 8000), // max input
    dimensions: 1536
  });
  
  return response.data[0].embedding;
}

export function buildEmbeddingText(
  title: string,
  description: string | null,
  tags: string[]
): string {
  return [title, description || '', ...tags].filter(Boolean).join(' ');
}
```

---

#### `backend/src/middleware/auth.ts`

```typescript
import { Request, Response, NextFunction } from 'express';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_KEY!
);

export interface AuthRequest extends Request {
  userId?: string;
}

export async function authenticate(
  req: AuthRequest,
  res: Response,
  next: NextFunction
) {
  const authHeader = req.headers.authorization;
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing authorization header' });
  }
  
  const token = authHeader.split(' ')[1];
  
  const { data: { user }, error } = await supabase.auth.getUser(token);
  
  if (error || !user) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
  
  req.userId = user.id;
  next();
}
```

---

#### `backend/src/middleware/upload.ts`

```typescript
import multer from 'multer';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';

const UPLOAD_DIR = process.env.UPLOAD_DIR || './uploads';

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOAD_DIR);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${uuidv4()}${ext}`);
  }
});

const fileFilter = (req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  const allowed = [
    'image/jpeg', 'image/png', 'image/gif', 'image/webp',
    'video/mp4', 'video/quicktime', 'video/webm',
    'audio/mpeg', 'audio/wav', 'audio/mp4', 'audio/ogg',
    'application/pdf'
  ];
  
  if (allowed.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error(`File type ${file.mimetype} not allowed`));
  }
};

export const uploadMiddleware = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 50 * 1024 * 1024 // 50MB max
  }
});
```

---

#### `backend/src/routes/upload.ts`

```typescript
import { Router, Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { uploadMiddleware } from '../middleware/upload';
import { detectTypeFromText, detectTypeFromMimetype } from '../services/detector';
import { analyzeContent } from '../services/ai';
import { generateEmbedding, buildEmbeddingText } from '../services/embeddings';
import pool from '../db/client';
import path from 'path';
import fs from 'fs';

const router = Router();

// POST /api/upload
// Handles both text/URL paste and file uploads
router.post('/', uploadMiddleware.single('file'), async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const { text } = req.body; // text input (URL or note)
  const file = req.file;

  if (!text && !file) {
    return res.status(400).json({ error: 'Provide either text or a file' });
  }

  let type = 'note' as any;
  let rawContent = '';
  let filePath: string | null = null;
  let fileUrl: string | null = null;
  let metadata: Record<string, any> = {};

  if (file) {
    // File upload path
    type = detectTypeFromMimetype(file.mimetype);
    rawContent = file.originalname;
  
    // Move file to user-specific subdirectory
    const userDir = path.join(process.env.UPLOAD_DIR || './uploads', userId);
    if (!fs.existsSync(userDir)) fs.mkdirSync(userDir, { recursive: true });
  
    const newPath = path.join(userDir, path.basename(file.path));
    fs.renameSync(file.path, newPath);
  
    filePath = newPath;
    fileUrl = `/api/files/${userId}/${path.basename(newPath)}`;
    metadata = {
      originalName: file.originalname,
      mimetype: file.mimetype,
      size: file.size
    };

    // For PDFs, extract text content (optional, basic version)
    if (type === 'pdf') {
      try {
        const pdfParse = require('pdf-parse');
        const dataBuffer = fs.readFileSync(newPath);
        const pdfData = await pdfParse(dataBuffer);
        rawContent = pdfData.text.substring(0, 3000); // first 3000 chars
      } catch {
        rawContent = file.originalname;
      }
    }
  } else {
    // Text / URL input
    rawContent = text.trim();
    type = detectTypeFromText(rawContent);
  }

  // AI Analysis
  const aiResult = await analyzeContent(type, rawContent, filePath || undefined);

  // Generate embedding
  const embeddingText = buildEmbeddingText(aiResult.title, aiResult.description, aiResult.tags);
  const embedding = await generateEmbedding(embeddingText);

  // Save to database
  const { rows } = await pool.query(
    `INSERT INTO items 
     (user_id, type, category, subcategory, title, description, tags, raw_content, file_path, file_url, metadata, embedding)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
     RETURNING *`,
    [
      userId,
      type,
      aiResult.category,
      aiResult.subcategory,
      aiResult.title,
      aiResult.description,
      aiResult.tags,
      rawContent,
      filePath,
      fileUrl,
      JSON.stringify(metadata),
      JSON.stringify(embedding)
    ]
  );

  const item = rows[0];
  // Don't return the full embedding in response
  delete item.embedding;

  return res.status(201).json({ item });
});

export default router;
```

---

#### `backend/src/routes/items.ts`

```typescript
import { Router, Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import pool from '../db/client';

const router = Router();

// GET /api/items — list all items for user, with optional category filter
router.get('/', async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const { category, subcategory, limit = 50, offset = 0 } = req.query;

  let query = `SELECT id, user_id, type, category, subcategory, title, description, tags, 
                      raw_content, file_url, metadata, created_at, updated_at
               FROM items WHERE user_id = $1`;
  const params: any[] = [userId];

  if (category) {
    params.push(category);
    query += ` AND category = $${params.length}`;
  }
  if (subcategory) {
    params.push(subcategory);
    query += ` AND subcategory = $${params.length}`;
  }

  query += ` ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
  params.push(limit, offset);

  const { rows } = await pool.query(query, params);
  return res.json({ items: rows });
});

// GET /api/items/:id
router.get('/:id', async (req: AuthRequest, res: Response) => {
  const { rows } = await pool.query(
    `SELECT id, user_id, type, category, subcategory, title, description, tags, 
            raw_content, file_url, metadata, created_at, updated_at
     FROM items WHERE id = $1 AND user_id = $2`,
    [req.params.id, req.userId]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Item not found' });
  return res.json({ item: rows[0] });
});

// DELETE /api/items/:id
router.delete('/:id', async (req: AuthRequest, res: Response) => {
  const { rows } = await pool.query(
    `DELETE FROM items WHERE id = $1 AND user_id = $2 RETURNING file_path`,
    [req.params.id, req.userId]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Item not found' });
  
  // Delete file from disk if exists
  if (rows[0].file_path) {
    const fs = require('fs');
    if (fs.existsSync(rows[0].file_path)) {
      fs.unlinkSync(rows[0].file_path);
    }
  }
  
  return res.json({ success: true });
});

export default router;
```

---

#### `backend/src/routes/search.ts`

```typescript
import { Router, Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { generateEmbedding } from '../services/embeddings';
import pool from '../db/client';

const router = Router();

// GET /api/search?q=flower
router.get('/', async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const query = (req.query.q as string)?.trim();
  
  if (!query) return res.json({ items: [] });

  // Run both searches in parallel
  const [keywordResults, semanticResults] = await Promise.all([
    // Keyword / full-text search
    pool.query(
      `SELECT id, user_id, type, category, subcategory, title, description, tags, 
              raw_content, file_url, metadata, created_at,
              ts_rank(to_tsvector('english', coalesce(title,'') || ' ' || coalesce(description,'') || ' ' || coalesce(array_to_string(tags, ' '), '')),
                      plainto_tsquery('english', $2)) as rank
       FROM items 
       WHERE user_id = $1
       AND to_tsvector('english', coalesce(title,'') || ' ' || coalesce(description,'') || ' ' || coalesce(array_to_string(tags, ' '), ''))
           @@ plainto_tsquery('english', $2)
       ORDER BY rank DESC
       LIMIT 20`,
      [userId, query]
    ),
  
    // Semantic / vector search
    generateEmbedding(query).then(embedding =>
      pool.query(
        `SELECT id, user_id, type, category, subcategory, title, description, tags,
                raw_content, file_url, metadata, created_at,
                1 - (embedding <=> $2::vector) as similarity
         FROM items
         WHERE user_id = $1 AND embedding IS NOT NULL
         ORDER BY embedding <=> $2::vector
         LIMIT 20`,
        [userId, JSON.stringify(embedding)]
      )
    )
  ]);

  // Merge and deduplicate results
  const seen = new Set<string>();
  const merged: any[] = [];

  // Add keyword results first (higher priority)
  for (const row of keywordResults.rows) {
    if (!seen.has(row.id)) {
      seen.add(row.id);
      merged.push({ ...row, match_type: 'keyword' });
    }
  }

  // Add semantic results that aren't already included
  for (const row of semanticResults.rows) {
    if (!seen.has(row.id) && row.similarity > 0.7) { // only high-similarity matches
      seen.add(row.id);
      merged.push({ ...row, match_type: 'semantic' });
    }
  }

  return res.json({ items: merged, query });
});

export default router;
```

---

#### `backend/src/routes/categories.ts`

```typescript
import { Router, Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import pool from '../db/client';

const router = Router();

// GET /api/categories — returns category counts and subcategories
router.get('/', async (req: AuthRequest, res: Response) => {
  const { rows } = await pool.query(
    `SELECT 
       category,
       subcategory,
       COUNT(*) as count,
       MAX(created_at) as latest
     FROM items
     WHERE user_id = $1
     GROUP BY category, subcategory
     ORDER BY category, count DESC`,
    [req.userId]
  );

  // Group by category
  const grouped: Record<string, any> = {};
  for (const row of rows) {
    if (!grouped[row.category]) {
      grouped[row.category] = { name: row.category, total: 0, subcategories: [] };
    }
    grouped[row.category].total += parseInt(row.count);
    if (row.subcategory) {
      grouped[row.category].subcategories.push({
        name: row.subcategory,
        count: parseInt(row.count),
        latest: row.latest
      });
    }
  }

  return res.json({ categories: Object.values(grouped) });
});

export default router;
```

---

#### `backend/src/index.ts`

```typescript
import express from 'express';
import cors from 'cors';
import path from 'path';
import dotenv from 'dotenv';
import 'express-async-errors';

dotenv.config();

import { authenticate } from './middleware/auth';
import uploadRoutes from './routes/upload';
import itemsRoutes from './routes/items';
import searchRoutes from './routes/search';
import categoriesRoutes from './routes/categories';

const app = express();
const PORT = process.env.PORT || 4000;

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Serve uploaded files
app.use('/api/files', express.static(path.resolve(process.env.UPLOAD_DIR || './uploads')));

// Health check
app.get('/health', (req, res) => res.json({ status: 'ok', timestamp: new Date() }));

// Protected routes (all require auth)
app.use('/api/upload', authenticate, uploadRoutes);
app.use('/api/items', authenticate, itemsRoutes);
app.use('/api/search', authenticate, searchRoutes);
app.use('/api/categories', authenticate, categoriesRoutes);

// Global error handler
app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Error:', err.message);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`🚀 BrainBox backend running on http://localhost:${PORT}`);
});
```

---

## Phase 4 — Frontend (Next.js)

### Step 4.1 — Initialize frontend

```bash
cd ../frontend
npx create-next-app@latest . --typescript --tailwind --app --no-src-dir --import-alias "@/*"
```

When prompted:

* Would you like to use Turbopack? → **No** (optional)

### Step 4.2 — Install frontend dependencies

```bash
npm install @supabase/supabase-js @supabase/auth-helpers-nextjs \
  axios lucide-react clsx tailwind-merge date-fns
```

### Step 4.3 — Create `frontend/.env.local`

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key_here
NEXT_PUBLIC_API_URL=http://localhost:4000
```

---

### Step 4.4 — Create all frontend files

#### `frontend/types/index.ts`

```typescript
export type ItemType = 'link' | 'image' | 'video' | 'pdf' | 'note' | 'audio';

export interface Item {
  id: string;
  user_id: string;
  type: ItemType;
  category: string;
  subcategory: string | null;
  title: string;
  description: string | null;
  tags: string[];
  raw_content: string | null;
  file_url: string | null;
  metadata: Record<string, any>;
  created_at: string;
  updated_at: string;
  match_type?: 'keyword' | 'semantic';
}

export interface Category {
  name: string;
  total: number;
  subcategories: { name: string; count: number; latest: string }[];
}
```

---

#### `frontend/lib/supabase.ts`

```typescript
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
```

---

#### `frontend/lib/api.ts`

```typescript
import axios from 'axios';
import { supabase } from './supabase';

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'
});

// Attach auth token to every request
api.interceptors.request.use(async (config) => {
  const { data: { session } } = await supabase.auth.getSession();
  if (session?.access_token) {
    config.headers.Authorization = `Bearer ${session.access_token}`;
  }
  return config;
});

export default api;
```

---

#### `frontend/app/layout.tsx`

```tsx
import type { Metadata } from 'next';
import { Playfair_Display, DM_Sans } from 'next/font/google';
import './globals.css';

const playfair = Playfair_Display({
  subsets: ['latin'],
  variable: '--font-playfair',
  display: 'swap'
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  variable: '--font-dm-sans',
  display: 'swap'
});

export const metadata: Metadata = {
  title: 'BrainBox — Your Personal Vault',
  description: 'Save anything. Find everything.'
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${playfair.variable} ${dmSans.variable}`}>
      <body className="bg-vault-bg text-vault-text font-sans antialiased">
        {children}
      </body>
    </html>
  );
}
```

---

#### `frontend/app/globals.css`

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

:root {
  --vault-bg: #0D0F14;
  --vault-surface: #161A24;
  --vault-surface-2: #1E2333;
  --vault-accent: #F5A623;
  --vault-accent-hover: #E8981A;
  --vault-text: #F0EDE8;
  --vault-muted: #6B7280;
  --vault-border: #2A2F3E;
}

* {
  scrollbar-width: thin;
  scrollbar-color: var(--vault-border) transparent;
}
```

---

#### `frontend/tailwind.config.ts`

```typescript
import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        'vault-bg': '#0D0F14',
        'vault-surface': '#161A24',
        'vault-surface-2': '#1E2333',
        'vault-accent': '#F5A623',
        'vault-muted': '#6B7280',
        'vault-text': '#F0EDE8',
        'vault-border': '#2A2F3E'
      },
      fontFamily: {
        display: ['var(--font-playfair)', 'serif'],
        sans: ['var(--font-dm-sans)', 'sans-serif']
      }
    }
  },
  plugins: []
};

export default config;
```

---

#### `frontend/app/page.tsx`

```tsx
import { redirect } from 'next/navigation';

// Root redirects to dashboard (auth check happens there)
export default function Home() {
  redirect('/dashboard');
}
```

---

#### `frontend/app/(auth)/login/page.tsx`

```tsx
'use client';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
  
    const { error } = await supabase.auth.signInWithPassword({ email, password });
  
    if (error) {
      setError(error.message);
      setLoading(false);
    } else {
      router.push('/dashboard');
    }
  };

  return (
    <div className="min-h-screen bg-vault-bg flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="font-display text-4xl text-vault-text mb-2">BrainBox</h1>
          <p className="text-vault-muted">Your personal second brain</p>
        </div>
      
        <div className="bg-vault-surface border border-vault-border rounded-2xl p-8">
          <h2 className="font-display text-2xl text-vault-text mb-6">Sign in</h2>
        
          {error && (
            <div className="bg-red-500/10 border border-red-500/30 text-red-400 rounded-lg p-3 mb-4 text-sm">
              {error}
            </div>
          )}
        
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="text-vault-muted text-sm block mb-1">Email</label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                className="w-full bg-vault-surface-2 border border-vault-border rounded-lg px-4 py-3 text-vault-text outline-none focus:border-vault-accent transition-colors"
                placeholder="you@example.com"
              />
            </div>
          
            <div>
              <label className="text-vault-muted text-sm block mb-1">Password</label>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                className="w-full bg-vault-surface-2 border border-vault-border rounded-lg px-4 py-3 text-vault-text outline-none focus:border-vault-accent transition-colors"
                placeholder="••••••••"
              />
            </div>
          
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-vault-accent hover:bg-amber-500 text-black font-semibold rounded-lg py-3 transition-colors disabled:opacity-50"
            >
              {loading ? 'Signing in...' : 'Sign in'}
            </button>
          </form>
        
          <p className="text-vault-muted text-sm text-center mt-6">
            No account?{' '}
            <Link href="/signup" className="text-vault-accent hover:underline">
              Sign up
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
```

---

#### `frontend/app/(auth)/signup/page.tsx`

```tsx
'use client';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function SignupPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const router = useRouter();

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
  
    const { error } = await supabase.auth.signUp({ email, password });
  
    if (error) {
      setError(error.message);
      setLoading(false);
    } else {
      setSuccess(true);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen bg-vault-bg flex items-center justify-center p-4">
        <div className="text-center max-w-md">
          <div className="text-5xl mb-4">✉️</div>
          <h2 className="font-display text-2xl text-vault-text mb-2">Check your email</h2>
          <p className="text-vault-muted">We sent a confirmation link to {email}. Click it to activate your account.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-vault-bg flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="font-display text-4xl text-vault-text mb-2">BrainBox</h1>
          <p className="text-vault-muted">Save anything. Find everything.</p>
        </div>
      
        <div className="bg-vault-surface border border-vault-border rounded-2xl p-8">
          <h2 className="font-display text-2xl text-vault-text mb-6">Create account</h2>
        
          {error && (
            <div className="bg-red-500/10 border border-red-500/30 text-red-400 rounded-lg p-3 mb-4 text-sm">
              {error}
            </div>
          )}
        
          <form onSubmit={handleSignup} className="space-y-4">
            <div>
              <label className="text-vault-muted text-sm block mb-1">Email</label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                className="w-full bg-vault-surface-2 border border-vault-border rounded-lg px-4 py-3 text-vault-text outline-none focus:border-vault-accent transition-colors"
              />
            </div>
          
            <div>
              <label className="text-vault-muted text-sm block mb-1">Password</label>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                minLength={6}
                className="w-full bg-vault-surface-2 border border-vault-border rounded-lg px-4 py-3 text-vault-text outline-none focus:border-vault-accent transition-colors"
              />
            </div>
          
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-vault-accent hover:bg-amber-500 text-black font-semibold rounded-lg py-3 transition-colors disabled:opacity-50"
            >
              {loading ? 'Creating account...' : 'Create account'}
            </button>
          </form>
        
          <p className="text-vault-muted text-sm text-center mt-6">
            Already have an account?{' '}
            <Link href="/login" className="text-vault-accent hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
```

---

#### `frontend/components/UploadInput.tsx`

```tsx
'use client';
import { useState, useRef, DragEvent } from 'react';
import api from '@/lib/api';
import { Item } from '@/types';
import { Upload, Link, FileText, Loader2 } from 'lucide-react';

interface Props {
  onItemAdded: (item: Item) => void;
}

export default function UploadInput({ onItemAdded }: Props) {
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const fileRef = useRef<HTMLInputElement>(null);

  const upload = async (formData: FormData) => {
    setLoading(true);
    setStatus('idle');
    try {
      const { data } = await api.post('/api/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      onItemAdded(data.item);
      setText('');
      setStatus('success');
      setTimeout(() => setStatus('idle'), 2000);
    } catch (err) {
      setStatus('error');
      setTimeout(() => setStatus('idle'), 3000);
    } finally {
      setLoading(false);
    }
  };

  const handleTextSubmit = async () => {
    if (!text.trim()) return;
    const fd = new FormData();
    fd.append('text', text.trim());
    await upload(fd);
  };

  const handleFile = async (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    await upload(fd);
  };

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  };

  return (
    <div className="w-full">
      <div
        className={`border-2 border-dashed rounded-2xl transition-all ${
          dragging ? 'border-vault-accent bg-vault-accent/5' : 'border-vault-border bg-vault-surface'
        }`}
        onDragOver={e => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
      >
        <div className="p-4">
          <textarea
            value={text}
            onChange={e => setText(e.target.value)}
            placeholder="Paste a link, type a note, or drop any file here..."
            rows={3}
            className="w-full bg-transparent text-vault-text placeholder-vault-muted outline-none resize-none text-base"
            onKeyDown={e => {
              if (e.key === 'Enter' && e.metaKey) handleTextSubmit();
            }}
          />
        
          <div className="flex items-center justify-between mt-2">
            <div className="flex gap-2">
              <button
                onClick={() => fileRef.current?.click()}
                className="flex items-center gap-1.5 text-vault-muted hover:text-vault-text text-sm transition-colors px-3 py-1.5 rounded-lg hover:bg-vault-surface-2"
              >
                <Upload size={14} />
                Upload file
              </button>
              <span className="text-vault-border text-sm self-center">or drop anywhere</span>
            </div>
          
            <button
              onClick={handleTextSubmit}
              disabled={!text.trim() || loading}
              className="flex items-center gap-2 bg-vault-accent hover:bg-amber-500 text-black font-semibold rounded-lg px-4 py-2 text-sm transition-colors disabled:opacity-40"
            >
              {loading ? <Loader2 size={14} className="animate-spin" /> : null}
              {loading ? 'Saving...' : status === 'success' ? '✓ Saved!' : 'Save to Vault'}
            </button>
          </div>
        </div>
      </div>
    
      <input
        ref={fileRef}
        type="file"
        className="hidden"
        accept="image/*,video/*,audio/*,.pdf"
        onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); }}
      />
    
      {status === 'error' && (
        <p className="text-red-400 text-sm mt-2">Failed to save. Please try again.</p>
      )}
      <p className="text-vault-muted text-xs mt-2 text-center">⌘ + Enter to save</p>
    </div>
  );
}
```

---

#### `frontend/components/ItemCard.tsx`

```tsx
'use client';
import { Item } from '@/types';
import { formatDistanceToNow } from 'date-fns';
import { ExternalLink, FileText, Image, Video, Music, File } from 'lucide-react';

interface Props {
  item: Item;
  onClick: (item: Item) => void;
}

const CATEGORY_ICONS: Record<string, any> = {
  Links: ExternalLink,
  Images: Image,
  Videos: Video,
  PDFs: FileText,
  Notes: FileText,
  Audio: Music,
};

const CATEGORY_COLORS: Record<string, string> = {
  Links: 'text-blue-400',
  Images: 'text-emerald-400',
  Videos: 'text-purple-400',
  PDFs: 'text-red-400',
  Notes: 'text-amber-400',
  Audio: 'text-pink-400',
};

export default function ItemCard({ item, onClick }: Props) {
  const Icon = CATEGORY_ICONS[item.category] || File;
  const colorClass = CATEGORY_COLORS[item.category] || 'text-vault-muted';
  
  const isImage = item.type === 'image' && item.file_url;
  const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

  return (
    <div
      onClick={() => onClick(item)}
      className="bg-vault-surface border border-vault-border rounded-xl overflow-hidden cursor-pointer hover:border-vault-accent/40 hover:-translate-y-0.5 transition-all duration-200 group"
    >
      {isImage && (
        <div className="h-40 overflow-hidden bg-vault-surface-2">
          <img
            src={`${apiBase}${item.file_url}`}
            alt={item.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        </div>
      )}
    
      <div className="p-4">
        <div className="flex items-start gap-2 mb-2">
          <Icon size={14} className={`${colorClass} mt-0.5 flex-shrink-0`} />
          <div className="flex-1 min-w-0">
            <h3 className="text-vault-text font-medium text-sm leading-tight line-clamp-2">
              {item.title}
            </h3>
          </div>
        </div>
      
        {item.description && (
          <p className="text-vault-muted text-xs line-clamp-2 mb-3 leading-relaxed">
            {item.description}
          </p>
        )}
      
        <div className="flex items-center justify-between">
          <div className="flex flex-wrap gap-1">
            {item.tags.slice(0, 3).map(tag => (
              <span key={tag} className="text-xs bg-vault-surface-2 text-vault-muted px-2 py-0.5 rounded-full">
                {tag}
              </span>
            ))}
          </div>
          <span className="text-vault-muted text-xs flex-shrink-0 ml-2">
            {formatDistanceToNow(new Date(item.created_at), { addSuffix: true })}
          </span>
        </div>
      
        {item.subcategory && (
          <div className="mt-2 pt-2 border-t border-vault-border">
            <span className={`text-xs ${colorClass}`}>{item.subcategory}</span>
          </div>
        )}
      </div>
    </div>
  );
}
```

---

#### `frontend/components/SearchBar.tsx`

```tsx
'use client';
import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Search } from 'lucide-react';

export default function SearchBar() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(searchParams.get('q') || '');

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      router.push(`/search?q=${encodeURIComponent(query.trim())}`);
    }
  };

  return (
    <form onSubmit={handleSearch} className="relative w-full max-w-lg">
      <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-vault-muted" />
      <input
        value={query}
        onChange={e => setQuery(e.target.value)}
        placeholder="Search your vault..."
        className="w-full bg-vault-surface border border-vault-border rounded-xl pl-9 pr-4 py-2.5 text-vault-text placeholder-vault-muted outline-none focus:border-vault-accent/60 transition-colors text-sm"
      />
    </form>
  );
}
```

---

#### `frontend/app/dashboard/page.tsx`

```tsx
'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import api from '@/lib/api';
import { Item, Category } from '@/types';
import UploadInput from '@/components/UploadInput';
import ItemCard from '@/components/ItemCard';
import SearchBar from '@/components/SearchBar';
import ItemModal from '@/components/ItemModal';
import { LogOut, ChevronRight } from 'lucide-react';

const ALL_CATEGORIES = ['All', 'Links', 'Images', 'Videos', 'PDFs', 'Notes', 'Audio'];

export default function DashboardPage() {
  const router = useRouter();
  const [items, setItems] = useState<Item[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [activeCategory, setActiveCategory] = useState('All');
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkAuth();
  }, []);

  useEffect(() => {
    fetchItems();
  }, [activeCategory]);

  const checkAuth = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) router.push('/login');
  };

  const fetchItems = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (activeCategory !== 'All') params.category = activeCategory;
      const { data } = await api.get('/api/items', { params });
      setItems(data.items);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const { data } = await api.get('/api/categories');
      setCategories(data.categories);
    } catch (err) {}
  };

  useEffect(() => { fetchCategories(); }, []);

  const handleItemAdded = (item: Item) => {
    setItems(prev => [item, ...prev]);
    fetchCategories();
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push('/login');
  };

  const handleDelete = async (id: string) => {
    await api.delete(`/api/items/${id}`);
    setItems(prev => prev.filter(i => i.id !== id));
    setSelectedItem(null);
    fetchCategories();
  };

  return (
    <div className="min-h-screen bg-vault-bg">
      {/* Header */}
      <header className="border-b border-vault-border bg-vault-surface/50 backdrop-blur sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center gap-4">
          <h1 className="font-display text-xl text-vault-text mr-4">BrainBox</h1>
          <SearchBar />
          <button onClick={handleLogout} className="ml-auto text-vault-muted hover:text-vault-text transition-colors">
            <LogOut size={18} />
          </button>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 py-6">
        {/* Upload Input */}
        <div className="mb-8">
          <UploadInput onItemAdded={handleItemAdded} />
        </div>

        {/* Category Tabs */}
        <div className="flex gap-2 mb-6 overflow-x-auto pb-1">
          {ALL_CATEGORIES.map(cat => {
            const catData = categories.find(c => c.name === cat);
            return (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`flex-shrink-0 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                  activeCategory === cat
                    ? 'bg-vault-accent text-black'
                    : 'bg-vault-surface border border-vault-border text-vault-muted hover:text-vault-text'
                }`}
              >
                {cat}
                {catData && (
                  <span className="ml-1.5 text-xs opacity-70">{catData.total}</span>
                )}
              </button>
            );
          })}
        </div>

        {/* Items Grid */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="bg-vault-surface border border-vault-border rounded-xl h-48 animate-pulse" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="text-center py-20">
            <div className="text-5xl mb-4">🗄️</div>
            <h2 className="font-display text-xl text-vault-text mb-2">Your vault is empty</h2>
            <p className="text-vault-muted">Start by pasting a link, typing a note, or dropping a file above.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {items.map(item => (
              <ItemCard key={item.id} item={item} onClick={setSelectedItem} />
            ))}
          </div>
        )}
      </div>

      {selectedItem && (
        <ItemModal
          item={selectedItem}
          onClose={() => setSelectedItem(null)}
          onDelete={handleDelete}
        />
      )}
    </div>
  );
}
```

---

#### `frontend/components/ItemModal.tsx`

```tsx
'use client';
import { Item } from '@/types';
import { X, Trash2, ExternalLink, Copy } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

interface Props {
  item: Item;
  onClose: () => void;
  onDelete: (id: string) => void;
}

export default function ItemModal({ item, onClose, onDelete }: Props) {
  const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
  
  const copyToClipboard = () => {
    navigator.clipboard.writeText(item.raw_content || item.title);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-vault-surface border border-vault-border rounded-2xl w-full max-w-lg max-h-[80vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="p-6">
          <div className="flex items-start justify-between mb-4">
            <div>
              <span className="text-xs text-vault-muted bg-vault-surface-2 px-2 py-1 rounded-full">
                {item.category} → {item.subcategory}
              </span>
            </div>
            <button onClick={onClose} className="text-vault-muted hover:text-vault-text">
              <X size={18} />
            </button>
          </div>
        
          <h2 className="font-display text-xl text-vault-text mb-2">{item.title}</h2>
        
          {item.description && (
            <p className="text-vault-muted text-sm leading-relaxed mb-4">{item.description}</p>
          )}
        
          {item.type === 'image' && item.file_url && (
            <img
              src={`${apiBase}${item.file_url}`}
              alt={item.title}
              className="w-full rounded-xl mb-4 max-h-64 object-contain bg-vault-surface-2"
            />
          )}
        
          {item.raw_content && item.type !== 'image' && (
            <div className="bg-vault-surface-2 rounded-lg p-3 mb-4">
              <p className="text-vault-text text-sm break-all">{item.raw_content.substring(0, 500)}</p>
            </div>
          )}
        
          <div className="flex flex-wrap gap-1.5 mb-4">
            {item.tags.map(tag => (
              <span key={tag} className="text-xs bg-vault-surface-2 text-vault-muted px-2 py-1 rounded-full">
                #{tag}
              </span>
            ))}
          </div>
        
          <p className="text-vault-muted text-xs mb-4">
            Saved {formatDistanceToNow(new Date(item.created_at), { addSuffix: true })}
          </p>
        
          <div className="flex gap-2">
            {item.type === 'link' && item.raw_content && (
              <a
                href={item.raw_content}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 bg-vault-accent text-black text-sm font-medium px-4 py-2 rounded-lg hover:bg-amber-500 transition-colors"
              >
                <ExternalLink size={14} />
                Open Link
              </a>
            )}
            <button
              onClick={copyToClipboard}
              className="flex items-center gap-1.5 bg-vault-surface-2 text-vault-text text-sm px-4 py-2 rounded-lg hover:bg-vault-border transition-colors"
            >
              <Copy size={14} />
              Copy
            </button>
            <button
              onClick={() => onDelete(item.id)}
              className="flex items-center gap-1.5 bg-red-500/10 text-red-400 text-sm px-4 py-2 rounded-lg hover:bg-red-500/20 transition-colors ml-auto"
            >
              <Trash2 size={14} />
              Delete
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
```

---

#### `frontend/app/search/page.tsx`

```tsx
'use client';
import { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import api from '@/lib/api';
import { Item } from '@/types';
import ItemCard from '@/components/ItemCard';
import ItemModal from '@/components/ItemModal';
import SearchBar from '@/components/SearchBar';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

function SearchResults() {
  const searchParams = useSearchParams();
  const query = searchParams.get('q') || '';
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);
  const router = useRouter();

  useEffect(() => {
    if (query) runSearch();
  }, [query]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) router.push('/login');
    });
  }, []);

  const runSearch = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/api/search', { params: { q: query } });
      setItems(data.items);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    await api.delete(`/api/items/${id}`);
    setItems(prev => prev.filter(i => i.id !== id));
    setSelectedItem(null);
  };

  return (
    <div className="min-h-screen bg-vault-bg">
      <header className="border-b border-vault-border bg-vault-surface/50 backdrop-blur sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center gap-4">
          <Link href="/dashboard" className="text-vault-muted hover:text-vault-text">
            <ArrowLeft size={18} />
          </Link>
          <h1 className="font-display text-xl text-vault-text mr-4">BrainBox</h1>
          <SearchBar />
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 py-6">
        <div className="mb-6">
          <h2 className="font-display text-2xl text-vault-text">
            {loading ? 'Searching...' : `${items.length} results for "${query}"`}
          </h2>
          {items.length > 0 && !loading && (
            <p className="text-vault-muted text-sm mt-1">
              Includes keyword matches and AI semantic matches
            </p>
          )}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="bg-vault-surface border border-vault-border rounded-xl h-48 animate-pulse" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="text-center py-20">
            <div className="text-5xl mb-4">🔍</div>
            <p className="text-vault-muted">No results found for "{query}"</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {items.map(item => (
              <ItemCard key={item.id} item={item} onClick={setSelectedItem} />
            ))}
          </div>
        )}
      </div>

      {selectedItem && (
        <ItemModal item={selectedItem} onClose={() => setSelectedItem(null)} onDelete={handleDelete} />
      )}
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense>
      <SearchResults />
    </Suspense>
  );
}
```

---

## Phase 5 — Running the Project

### Terminal 1 — Start Backend

```bash
cd BrainBox/backend
npm run dev
```

You should see:

```
🚀 BrainBox backend running on http://localhost:4000
```

### Terminal 2 — Start Frontend

```bash
cd BrainBox/frontend
npm run dev
```

You should see:

```
▲ Next.js 14.x.x
- Local: http://localhost:3000
```

### Open in browser

→ **http://localhost:3000**

---

## Phase 6 — Testing the Flow

1. **Sign up** at `/signup` with email + password
2. **Confirm email** (check inbox — Supabase sends a link)
3. **Log in** at `/login`
4. **Dashboard loads** — paste a URL in the input (e.g. `https://github.com`)
5. Hit **Save to Vault** — wait ~3-5 seconds for AI analysis
6. **Card appears** in the grid with AI-generated title, description, and tags
7. Try uploading an **image** — drop a photo on the input area
8. Go to **search** — type "github" or something related to what you saved
9. Results appear from both keyword and semantic search

---

## Common Issues & Fixes

| Issue                              | Fix                                                                    |
| ---------------------------------- | ---------------------------------------------------------------------- |
| `Cannot find module 'pdf-parse'` | Run `npm install pdf-parse`in backend                                |
| Supabase auth error                | Check that your `.env`keys match exactly from Supabase dashboard     |
| `embedding <=>`operator fails    | Make sure pgvector extension is enabled in Supabase                    |
| File upload fails                  | Make sure `backend/uploads/`directory exists                         |
| CORS error                         | Ensure `FRONTEND_URL`in backend `.env`is `http://localhost:3000` |
| OpenAI embeddings fail             | Verify `OPENAI_API_KEY`is valid and has credits                      |

---

## Project is Complete ✓

You now have a fully working BrainBox:

* ✅ Multi-user auth (Supabase)
* ✅ Single input for any content type
* ✅ AI categorization + tagging (Claude)
* ✅ Image understanding (Claude Vision)
* ✅ Auto-organized categories + subcategories
* ✅ Keyword search (PostgreSQL FTS)
* ✅ Semantic search (pgvector + OpenAI embeddings)
* ✅ Dark luxury UI
* ✅ File upload to local disk
