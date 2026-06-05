import { Router, Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { generateEmbedding } from '../services/embeddings';
import pool from '../db/client';
import { QueryResult } from 'pg';

const router = Router();

router.get('/', async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const query = (req.query.q as string)?.trim();
  const limit = Math.min(parseInt((req.query.limit as string) || '40'), 100);

  if (!query) return res.json({ items: [], total: 0 });

  const [keywordResults, semanticResults] = await Promise.allSettled([
    pool.query(
      `SELECT id, user_id, type, category, subcategory, title, description, tags,
              raw_content, file_url, metadata, created_at,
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
    ),
    (async () => {
      const embedding = await generateEmbedding(query);
      if (!embedding) return { rows: [] } as unknown as QueryResult<any>;
      return pool.query(
        `SELECT id, user_id, type, category, subcategory, title, description, tags,
                raw_content, file_url, metadata, created_at,
                1 - (embedding <=> $2::vector) AS similarity
         FROM items
         WHERE user_id = $1 AND embedding IS NOT NULL
         ORDER BY embedding <=> $2::vector
         LIMIT $3`,
        [userId, JSON.stringify(embedding), limit]
      );
    })()
  ]);

  const kw = keywordResults.status === 'fulfilled' ? keywordResults.value.rows : [];
  const sm = semanticResults.status === 'fulfilled' ? semanticResults.value.rows : [];

  const seen = new Set<string>();
  const merged: any[] = [];

  for (const row of kw) {
    if (!seen.has(row.id)) {
      seen.add(row.id);
      merged.push({ ...row, match_type: 'keyword' });
    }
  }

  for (const row of sm) {
    if (!seen.has(row.id) && row.similarity >= 0.65) {
      seen.add(row.id);
      merged.push({ ...row, match_type: 'semantic' });
    }
  }

  return res.json({
    items: merged,
    query,
    keyword_count: kw.length,
    semantic_count: merged.filter(i => i.match_type === 'semantic').length,
    total: merged.length
  });
});

export default router;
