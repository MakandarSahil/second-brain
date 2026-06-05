-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE public.items (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

  type          TEXT NOT NULL CHECK (type IN ('link', 'image', 'video', 'pdf', 'note', 'audio')),
  category      TEXT NOT NULL CHECK (category IN ('Links', 'Images', 'Videos', 'PDFs', 'Notes', 'Audio')),
  subcategory   TEXT,

  title         TEXT NOT NULL,
  description   TEXT,
  tags          TEXT[] NOT NULL DEFAULT '{}',
  raw_content   TEXT,
  extracted_text TEXT,

  file_path     TEXT,
  file_url      TEXT,
  file_name     TEXT,
  file_size     BIGINT,
  mime_type     TEXT,

  ai_confidence FLOAT DEFAULT 1.0,
  embedding     vector(384),

  metadata      JSONB NOT NULL DEFAULT '{}',

  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users_own_items_select" ON public.items
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "users_own_items_insert" ON public.items
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "users_own_items_update" ON public.items
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "users_own_items_delete" ON public.items
  FOR DELETE USING (auth.uid() = user_id);

CREATE INDEX items_fts_idx ON public.items
  USING gin(
    to_tsvector('english',
      COALESCE(title, '') || ' ' ||
      COALESCE(file_name, '') || ' ' ||
      COALESCE(description, '') || ' ' ||
      COALESCE(array_to_string(tags, ' '), '') || ' ' ||
      COALESCE(raw_content, '') || ' ' ||
      COALESCE(extracted_text, '') || ' ' ||
      COALESCE(metadata::text, '') || ' ' ||
      COALESCE(extracted_text, '')
    )
  );

CREATE INDEX items_title_trgm_idx ON public.items USING gin(title gin_trgm_ops);
CREATE INDEX items_file_name_trgm_idx ON public.items USING gin(file_name gin_trgm_ops);

CREATE INDEX items_embedding_idx ON public.items
  USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);

CREATE INDEX items_user_category_idx ON public.items(user_id, category);

CREATE INDEX items_user_created_idx ON public.items(user_id, created_at DESC);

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
