# BrainBox: Features & Architecture Guide

BrainBox is an intelligent "second-brain" digital vault designed to solve the problem of scattered digital artifacts. It allows users to store links, photos, videos, PDFs, and text notes in a single input field, letting the AI organize everything autonomously.

This guide details all the core features of BrainBox and explains how they work under the hood.

---

## 1. Universal Upload Input

**What it does:**
The single magic input box is the user's only interaction point for saving things. It eliminates friction by accepting any type of data without requiring manual categorization.

**How it works:**
- **Input Modes:** Supports text pasting (URLs, notes), drag-and-drop for files, and an OS file picker.
- **Submission:** Triggered via the "Save to Vault" button, `⌘+Enter`/`Ctrl+Enter`, or by simply dropping a file.
- **Client-Side Validation:** Ensures files are of allowed types (images, videos, audio, PDFs) and under the 50MB limit before hitting the backend.
- **Processing States:** The UI clearly indicates when the system is "Detecting type...", "AI analyzing...", and "Saving...", locking the input while processing.

---

## 2. AI Processing Pipeline

**What it does:**
The core intelligence of BrainBox. It automatically identifies what the user uploaded, extracts meaningful text, asks AI to categorize it and write a description, and finally computes a semantic embedding for advanced search.

**How it works (Step-by-step):**
1. **Type Detection (`detector.ts`)**: 
   - Uses file mimetypes (e.g., `image/jpeg` -> `image`) or parses text to detect URLs (e.g., checking for `youtube.com` -> `video`, `.pdf` -> `pdf`). If it's pure text, it's categorized as a `note`.
2. **Content Extraction (`extractor.ts`)**:
   - *Links*: Fetches the URL to extract OpenGraph metadata (`og:title`, `og:description`, etc.).
   - *Images*: Passed directly as Base64.
   - *PDFs*: Uses `pdf-parse` to extract text content.
3. **AI Analysis (`ai.ts`)**:
   - *Text/Links/Notes/PDFs*: Sent to Groq (`llama-3.3-70b-versatile`).
   - *Images*: Sent to Anthropic Claude Vision (`claude-opus-4-5`).
   - The AI is strictly prompted to return JSON with a fixed Category (e.g., "Links", "Images"), a specific generated Subcategory (e.g., "Dev Tutorial"), a descriptive title, a 2-3 sentence description, and 6-10 highly relevant tags.
4. **Embeddings (`embeddings.ts`)**:
   - Generates a 1536-dimensional or 384-dimensional vector embedding combining the title, description, tags, and category using HuggingFace (`all-MiniLM-L6-v2`) or Groq.
5. **Storage**: Data and embeddings are saved to PostgreSQL (via Supabase), and files are saved to the local disk.

---

## 3. Global Search (Keyword + Semantic)

**What it does:**
Allows users to find their items using exact keywords or vague semantic concepts (e.g., "that flower photo" or "the article about system design").

**How it works:**
The backend runs **two parallel queries** and merges the results:
1. **Full-Text Search (Keyword)**: Uses PostgreSQL's `to_tsvector` and `plainto_tsquery` to search the title, description, tags, and extracted text.
2. **Semantic Search (AI Vector Search)**: Generates an embedding of the user's search query and uses pgvector's cosine similarity (`<=>`) to find the closest matches in the database.
- Results are deduplicated. Keyword matches are ranked higher, and semantic matches are appended at the end with an "AI match" badge.

---

## 4. Dashboard & Vault View

**What it does:**
The primary interface where users browse their saved content. Designed with a "Dark Luxury Vault" aesthetic.

**How it works:**
- **Item Grid**: A responsive grid showing all items, sorted newest-first by default. Includes infinite scrolling or pagination.
- **Category Sidebar**: Displays fixed categories (Links, Images, Videos, PDFs, Notes, Audio) with item counts. Clicking a category filters the grid and reveals AI-generated subcategories for deeper filtering.
- **Sort & Filter**: Users can sort (Newest, Oldest, A-Z) and filter by specific data types.

---

## 5. Rich Item Cards & Modal

**What it does:**
Displays individual items beautifully in the grid and offers a deep-dive view when clicked.

**How it works:**
- **Item Cards**:
  - Displays a type-specific thumbnail (e.g., image cover, website favicon, or text snippet).
  - Shows the AI-generated subcategory, title, truncated description, tags, and relative time.
- **Item Detail Modal**:
  - Opens as a full-screen overlay when a card is clicked.
  - Shows the full preview (e.g., full-size image, YouTube iframe, PDF preview, or Audio player).
  - Allows users to copy links, edit tags, download files, or delete the item permanently.

---

## 6. Authentication & Security

**What it does:**
Ensures multi-user isolation where users can only ever access their own vault.

**How it works:**
- Uses **Supabase Auth** (JWT-based).
- Users log in or sign up, receiving an access token stored on the frontend.
- **Backend Middleware (`auth.ts`)**: Every request to the Node.js API must include the Bearer token. The backend verifies this using the Supabase Service Key.
- **Database Level (RLS)**: PostgreSQL Row Level Security is strictly enforced. Every `items` query is scoped with `WHERE user_id = auth.uid()`, preventing any cross-user data leakage.

---

## 7. Intelligent Tagging & Subcategories

**What it does:**
Instead of forcing users to build their own folder hierarchies, BrainBox creates them dynamically.

**How it works:**
- The AI generates 6-10 highly searchable tags based on the item's topic, entities (people, places), and type.
- The AI generates a 1-3 word *Subcategory* (e.g., "Tax Invoice", "Podcast Episode").
- The frontend dynamically groups items by these AI subcategories under the main fixed categories in the sidebar.
