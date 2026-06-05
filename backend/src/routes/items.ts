import { Router, Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import pool from '../db/client';
import fs from 'fs';

const router = Router();

router.get('/', async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const { category, subcategory, type, sort = 'newest', limit = '24', offset = '0' } = req.query;

  const limitNum = Math.min(parseInt(limit as string) || 24, 100);
  const offsetNum = parseInt(offset as string) || 0;

  let whereClause = 'WHERE user_id = $1';
  const params: any[] = [userId];
  let paramIndex = 1;

  if (category) {
    params.push(category);
    whereClause += ` AND category = $${++paramIndex}`;
  }
  if (subcategory) {
    params.push(subcategory);
    whereClause += ` AND subcategory = $${++paramIndex}`;
  }
  if (type) {
    params.push(type);
    whereClause += ` AND type = $${++paramIndex}`;
  }

  let orderBy = 'ORDER BY created_at DESC';
  if (sort === 'oldest') orderBy = 'ORDER BY created_at ASC';
  else if (sort === 'az') orderBy = 'ORDER BY title ASC';

  params.push(limitNum, offsetNum);

  const countResult = await pool.query(
    `SELECT COUNT(*) FROM items ${whereClause}`,
    params.slice(0, -2)
  );

  const { rows } = await pool.query(
    `SELECT id, user_id, type, category, subcategory, title, description, tags, 
            raw_content, file_url, file_name, mime_type, metadata, created_at, updated_at
     FROM items ${whereClause} ${orderBy} LIMIT $${++paramIndex} OFFSET $${++paramIndex}`,
    params
  );

  return res.json({
    items: rows,
    total: parseInt(countResult.rows[0].count),
    limit: limitNum,
    offset: offsetNum
  });
});

router.get('/:id', async (req: AuthRequest, res: Response) => {
  const { rows } = await pool.query(
    `SELECT id, user_id, type, category, subcategory, title, description, tags, 
            raw_content, file_url, file_name, mime_type, metadata, created_at, updated_at
     FROM items WHERE id = $1 AND user_id = $2`,
    [req.params.id, req.userId]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Item not found' });
  return res.json({ item: rows[0] });
});

router.patch('/:id', async (req: AuthRequest, res: Response) => {
  const { tags } = req.body;
  if (!Array.isArray(tags)) {
    return res.status(400).json({ error: 'tags must be an array' });
  }

  const { rows } = await pool.query(
    `UPDATE items SET tags = $1 WHERE id = $2 AND user_id = $3
     RETURNING id, user_id, type, category, subcategory, title, description, tags, raw_content, file_url, file_name, mime_type, metadata, created_at, updated_at`,
    [tags, req.params.id, req.userId]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Item not found' });
  return res.json({ item: rows[0] });
});

router.delete('/:id', async (req: AuthRequest, res: Response) => {
  const { rows } = await pool.query(
    `DELETE FROM items WHERE id = $1 AND user_id = $2 RETURNING file_path`,
    [req.params.id, req.userId]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Item not found' });

  if (rows[0].file_path) {
    if (fs.existsSync(rows[0].file_path)) {
      fs.unlinkSync(rows[0].file_path);
    }
  }

  return res.json({ success: true });
});

export default router;
