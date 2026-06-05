import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';
import 'express-async-errors';

dotenv.config();

import { authenticate, verifyAccessToken } from './middleware/auth';
import uploadRoutes from './routes/upload';
import itemsRoutes from './routes/items';
import searchRoutes from './routes/search';
import categoriesRoutes from './routes/categories';
import pool from './db/client';

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors({
  origin: true,
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

app.get('/health', (req, res) => res.json({
  status: 'ok',
  timestamp: new Date().toISOString(),
  version: '1.0.0'
}));

app.get('/api/files/:itemId', async (req, res) => {
  const bearerToken = req.headers.authorization?.startsWith('Bearer ')
    ? req.headers.authorization.split(' ')[1]
    : null;
  const queryToken = typeof req.query.access_token === 'string' ? req.query.access_token : null;
  const token = bearerToken || queryToken;

  if (!token) {
    return res.status(401).json({ error: 'Missing authorization token' });
  }

  const userId = await verifyAccessToken(token);
  if (!userId) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }

  const { rows } = await pool.query(
    `SELECT file_path, file_name, mime_type FROM items WHERE id = $1 AND user_id = $2`,
    [req.params.itemId, userId]
  );

  const item = rows[0];
  if (!item?.file_path || !fs.existsSync(item.file_path)) {
    return res.status(404).json({ error: 'File not found' });
  }

  if (item.mime_type) {
    res.type(item.mime_type);
  }

  const disposition = req.query.download === '1' ? 'attachment' : 'inline';
  const safeFileName = item.file_name || path.basename(item.file_path);
  res.setHeader('Content-Disposition', `${disposition}; filename="${safeFileName.replace(/"/g, '')}"`);

  return res.sendFile(path.resolve(item.file_path));
});

app.use('/api/upload', authenticate, uploadRoutes);
app.use('/api/items', authenticate, itemsRoutes);
app.use('/api/search', authenticate, searchRoutes);
app.use('/api/categories', authenticate, categoriesRoutes);

app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error(`[${new Date().toISOString()}] ERROR:`, err.message);

  if (err.message.includes('File too large')) {
    return res.status(400).json({ error: 'File exceeds 50MB limit' });
  }
  if (err.message.includes('not allowed')) {
    return res.status(400).json({ error: 'File type not supported' });
  }
  if (err.message.includes('Groq')) {
    return res.status(503).json({ error: 'AI service temporarily unavailable' });
  }

  res.status(500).json({ error: 'Something went wrong. Please try again.' });
});

app.listen(PORT, () => {
  console.log(`BrainBox backend running on http://localhost:${PORT}`);
});
