import { Router, Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { uploadMiddleware } from '../middleware/upload';
import { detectTypeFromText, detectTypeFromMimetype, detectTypeFromFilename } from '../services/detector';
import { analyzeContent } from '../services/ai';
import { generateEmbedding, buildEmbeddingText } from '../services/embeddings';
import { extractURLMetadata, extractPDFText, extractTextFromFile, extractYouTubeId, extractYouTubeMetadata } from '../services/extractor';
import pool from '../db/client';
import path from 'path';
import fs from 'fs';

const router = Router();

router.post('/', uploadMiddleware.single('file'), async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const { text } = req.body;
  const file = req.file;

  if (!text && !file) {
    return res.status(400).json({ error: 'Provide either text or a file' });
  }

  let type: string = 'note';
  let rawContent = '';
  let extractedText = '';
  let filePath: string | null = null;
  let fileUrl: string | null = null;
  let fileName: string | null = null;
  let fileSize: number | null = null;
  let mimeType: string | null = null;
  let metadata: Record<string, any> = {};
  let analysisRawContent = '';

  if (file) {
    type = detectTypeFromMimetype(file.mimetype);
    if (type === 'note') {
      type = detectTypeFromFilename(file.originalname);
    }
    fileName = file.originalname;
    fileSize = file.size;
    mimeType = file.mimetype;
    rawContent = file.originalname;
    analysisRawContent = file.originalname;

    const userDir = path.join(process.env.UPLOAD_DIR || './uploads', userId);
    if (!fs.existsSync(userDir)) fs.mkdirSync(userDir, { recursive: true });

    const newPath = path.join(userDir, path.basename(file.path));
    fs.renameSync(file.path, newPath);
    filePath = newPath;
    fileUrl = `/api/files/${userId}/${path.basename(newPath)}`;

    metadata = { originalName: file.originalname, mimetype: file.mimetype, size: file.size };

    if (type === 'pdf') {
      const pdfData = await extractPDFText(newPath);
      extractedText = pdfData.text;
      metadata.pageCount = pdfData.pageCount;
      if (pdfData.author) metadata.author = pdfData.author;
    } else {
      const extractedFile = extractTextFromFile(newPath, file.mimetype, file.originalname);
      extractedText = extractedFile.text;
      metadata = { ...metadata, ...extractedFile.metadata };
    }

    if (extractedText) {
      analysisRawContent = extractedText;
    }
  } else {
    rawContent = text.trim();
    analysisRawContent = rawContent;
    type = detectTypeFromText(rawContent);
    const originalUrl = rawContent;

    if (type === 'link' || type === 'video') {
      const urlMeta = await extractURLMetadata(originalUrl);
      metadata = {
        domain: urlMeta.domain,
        favicon: urlMeta.favicon,
        og_title: urlMeta.title,
        og_description: urlMeta.description,
        og_image: urlMeta.ogImage
      };

      const ytId = extractYouTubeId(originalUrl);
      if (ytId) {
        metadata.youtube_id = ytId;
        metadata.thumbnail = `https://img.youtube.com/vi/${ytId}/mqdefault.jpg`;

        const ytMeta = await extractYouTubeMetadata(originalUrl);
        if (ytMeta.title) metadata.youtube_title = ytMeta.title;
        if (ytMeta.description) metadata.youtube_description = ytMeta.description;
        if (ytMeta.thumbnailUrl) metadata.thumbnail = ytMeta.thumbnailUrl;
      }

      analysisRawContent = [
        `URL: ${originalUrl}`,
        urlMeta.title ? `Page title: ${urlMeta.title}` : '',
        urlMeta.description ? `Page description: ${urlMeta.description}` : '',
        metadata.youtube_title ? `Video title: ${metadata.youtube_title}` : '',
        metadata.youtube_description ? `Video description: ${metadata.youtube_description}` : ''
      ].filter(Boolean).join('\n');
    }
  }

  const aiResult = await analyzeContent({
    type: type as any,
    rawContent: analysisRawContent || rawContent,
    extractedText,
    filePath: filePath || undefined,
    fileName,
    mimeType,
    metadata
  });

  const embeddingText = buildEmbeddingText(
    aiResult.title,
    aiResult.description,
    aiResult.tags,
    aiResult.subcategory,
    aiResult.category,
    extractedText,
    rawContent
  );
  const embedding = await generateEmbedding(embeddingText);

  const { rows } = await pool.query(
    `INSERT INTO items 
     (user_id, type, category, subcategory, title, description, tags, raw_content, extracted_text, file_path, file_url, file_name, file_size, mime_type, metadata, embedding)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
     RETURNING *`,
    [
      userId, type, aiResult.category, aiResult.subcategory, aiResult.title,
      aiResult.description, aiResult.tags, rawContent, extractedText,
      filePath, fileUrl, fileName, fileSize, mimeType,
      JSON.stringify(metadata), embedding ? JSON.stringify(embedding) : null
    ]
  );

  const item = rows[0];
  delete item.embedding;

  return res.status(201).json({ item });
});

export default router;
