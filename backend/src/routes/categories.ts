import { Router, Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import pool from '../db/client';

const router = Router();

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

  const grouped: Record<string, any> = {};
  let totalItems = 0;
  let totalStorage = 0;

  for (const row of rows) {
    if (!grouped[row.category]) {
      grouped[row.category] = { name: row.category, total: 0, subcategories: [] };
    }
    grouped[row.category].total += parseInt(row.count);
    totalItems += parseInt(row.count);
    if (row.subcategory) {
      grouped[row.category].subcategories.push({
        name: row.subcategory,
        count: parseInt(row.count),
        latest: row.latest
      });
    }
  }

  const stats = await pool.query(
    `SELECT COALESCE(SUM(file_size), 0) as total_storage_bytes FROM items WHERE user_id = $1`,
    [req.userId]
  );
  totalStorage = parseInt(stats.rows[0]?.total_storage_bytes) || 0;

  return res.json({
    categories: Object.values(grouped),
    stats: { total_items: totalItems, total_storage_bytes: totalStorage }
  });
});

export default router;
