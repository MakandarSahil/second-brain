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
  const candidateLimit = Math.min(limit * 2, 120);

  if (!query) return res.json({ items: [], total: 0 });

  const normalizedQuery = query.toLowerCase();
  const exactQuery = normalizedQuery.replace(/\s+/g, ' ').trim();

  const [keywordResults, semanticResults] = await Promise.allSettled([
    pool.query(
      `SELECT id, user_id, type, category, subcategory, title, description, tags,
              raw_content, file_url, metadata, created_at,
              CASE
                WHEN lower(COALESCE(title, '')) = $2 THEN 100
                WHEN lower(COALESCE(file_name, '')) = $2 THEN 95
                WHEN lower(COALESCE(title, '')) LIKE '%' || $2 || '%' THEN 90
                WHEN lower(COALESCE(file_name, '')) LIKE '%' || $2 || '%' THEN 85
                WHEN lower(COALESCE(description, '')) LIKE '%' || $2 || '%' THEN 70
                WHEN lower(COALESCE(raw_content, '')) LIKE '%' || $2 || '%' THEN 60
                WHEN lower(COALESCE(extracted_text, '')) LIKE '%' || $2 || '%' THEN 55
                ELSE 0
              END AS exact_rank
       FROM items
       WHERE user_id = $1
         AND (
           lower(COALESCE(title, '')) LIKE '%' || $2 || '%'
           OR lower(COALESCE(file_name, '')) LIKE '%' || $2 || '%'
           OR lower(COALESCE(description, '')) LIKE '%' || $2 || '%'
           OR lower(COALESCE(raw_content, '')) LIKE '%' || $2 || '%'
           OR lower(COALESCE(extracted_text, '')) LIKE '%' || $2 || '%'
           OR lower(COALESCE(array_to_string(tags, ' '), '')) LIKE '%' || $2 || '%'
           OR lower(COALESCE(subcategory, '')) LIKE '%' || $2 || '%'
           OR lower(COALESCE(category, '')) LIKE '%' || $2 || '%'
           OR lower(COALESCE(metadata::text, '')) LIKE '%' || $2 || '%'
         )
       ORDER BY exact_rank DESC, created_at DESC
       LIMIT $3`,
      [userId, exactQuery, candidateLimit]
    ),
    pool.query(
      `SELECT id, user_id, type, category, subcategory, title, description, tags,
              raw_content, file_url, metadata, created_at,
              ts_rank_cd(
                to_tsvector('english', COALESCE(title,'') || ' ' || COALESCE(file_name,'') || ' ' || COALESCE(description,'') || ' ' || COALESCE(array_to_string(tags,' '),'') || ' ' || COALESCE(extracted_text,'') || ' ' || COALESCE(raw_content,'') || ' ' || COALESCE(metadata::text,'')),
                websearch_to_tsquery('english', $2)
              ) AS text_rank,
              GREATEST(
                similarity(COALESCE(title,''), $2),
                similarity(COALESCE(file_name,''), $2),
                similarity(COALESCE(description,''), $2),
                similarity(COALESCE(raw_content,''), $2),
                similarity(COALESCE(extracted_text,''), $2),
                similarity(COALESCE(subcategory,''), $2),
                similarity(COALESCE(category,''), $2),
                similarity(COALESCE(array_to_string(tags,' '),''), $2),
                similarity(COALESCE(metadata::text,''), $2)
              ) AS fuzzy_rank
       FROM items
       WHERE user_id = $1
         AND (
           to_tsvector('english', COALESCE(title,'') || ' ' || COALESCE(file_name,'') || ' ' || COALESCE(description,'') || ' ' || COALESCE(array_to_string(tags,' '),'') || ' ' || COALESCE(extracted_text,'') || ' ' || COALESCE(raw_content,'') || ' ' || COALESCE(metadata::text,''))
             @@ websearch_to_tsquery('english', $2)
           OR COALESCE(title,'') ILIKE '%' || $2 || '%'
           OR COALESCE(file_name,'') ILIKE '%' || $2 || '%'
           OR COALESCE(description,'') ILIKE '%' || $2 || '%'
           OR COALESCE(raw_content,'') ILIKE '%' || $2 || '%'
           OR COALESCE(extracted_text,'') ILIKE '%' || $2 || '%'
           OR COALESCE(subcategory,'') ILIKE '%' || $2 || '%'
           OR COALESCE(category,'') ILIKE '%' || $2 || '%'
           OR COALESCE(array_to_string(tags,' '),'') ILIKE '%' || $2 || '%'
           OR COALESCE(metadata::text,'') ILIKE '%' || $2 || '%'
           OR GREATEST(
             similarity(COALESCE(title,''), $2),
             similarity(COALESCE(file_name,''), $2),
             similarity(COALESCE(description,''), $2),
             similarity(COALESCE(raw_content,''), $2),
             similarity(COALESCE(extracted_text,''), $2),
             similarity(COALESCE(subcategory,''), $2),
             similarity(COALESCE(category,''), $2),
             similarity(COALESCE(array_to_string(tags,' '),''), $2),
             similarity(COALESCE(metadata::text,''), $2)
           ) >= 0.12
         )
       ORDER BY (text_rank * 4 + fuzzy_rank * 2) DESC, created_at DESC
       LIMIT $3`,
      [userId, query, candidateLimit]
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
        [userId, JSON.stringify(embedding), candidateLimit]
      );
    })()
  ]);

  const kw = keywordResults.status === 'fulfilled' ? keywordResults.value.rows : [];
  const sm = semanticResults.status === 'fulfilled' ? semanticResults.value.rows : [];

  const mergedMap = new Map<string, any>();

  for (const row of kw) {
    const exactRank = Number(row.exact_rank || 0);
    const keywordScore = exactRank > 0 ? exactRank + Number(row.text_rank || 0) * 4 + Number(row.fuzzy_rank || 0) * 2 : Number(row.text_rank || 0) * 4 + Number(row.fuzzy_rank || 0) * 2;
    mergedMap.set(row.id, {
      ...row,
      match_type: 'keyword',
      _keywordScore: keywordScore,
      _semanticScore: 0,
      _combinedScore: keywordScore
    });
  }

  for (const row of sm) {
    if (Number(row.similarity || 0) < 0.2) continue;

    const existing = mergedMap.get(row.id);
    const semanticScore = Number(row.similarity || 0) * 5;

    if (existing) {
      const keywordScore = existing._keywordScore || 0;
      const combinedScore = keywordScore + semanticScore;
      mergedMap.set(row.id, {
        ...existing,
        similarity: row.similarity,
        _semanticScore: semanticScore,
        _combinedScore: combinedScore,
        match_type: semanticScore > keywordScore ? 'semantic' : 'keyword'
      });
    } else {
      mergedMap.set(row.id, {
        ...row,
        match_type: 'semantic',
        _keywordScore: 0,
        _semanticScore: semanticScore,
        _combinedScore: semanticScore
      });
    }
  }

  const merged = Array.from(mergedMap.values())
    .sort((a, b) => Number(b._combinedScore || 0) - Number(a._combinedScore || 0))
    .slice(0, limit)
    .map(({ _keywordScore, _semanticScore, _combinedScore, text_rank, fuzzy_rank, similarity, ...item }) => item);

  return res.json({
    items: merged,
    query,
    keyword_count: kw.length,
    semantic_count: merged.filter(i => i.match_type === 'semantic').length,
    total: merged.length
  });
});

export default router;
