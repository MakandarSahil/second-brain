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

app.use(cors({
  origin: true,
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

app.use('/api/files', express.static(path.resolve(process.env.UPLOAD_DIR || './uploads')));

app.get('/health', (req, res) => res.json({
  status: 'ok',
  timestamp: new Date().toISOString(),
  version: '1.0.0'
}));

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
