import axios from 'axios';
import fs from 'fs';
import path from 'path';

export async function extractURLMetadata(url: string): Promise<{
  title?: string;
  description?: string;
  ogImage?: string;
  domain: string;
  favicon: string;
}> {
  try {
    const { data: html } = await axios.get(url, {
      timeout: 5000,
      headers: { 'User-Agent': 'BrainBox/1.0' }
    });

    const getMeta = (prop: string): string | undefined => {
      const match = html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']+)["']`, 'i'));
      return match?.[1];
    };
    const getMetaAlt = (prop: string): string | undefined => {
      const match = html.match(new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${prop}["']`, 'i'));
      return match?.[1];
    };

    const title = getMeta('og:title') || getMeta('twitter:title') || html.match(/<title>([^<]+)<\/title>/i)?.[1];
    const description = getMeta('og:description') || getMeta('twitter:description') || getMeta('description');
    const ogImage = getMeta('og:image') || getMeta('twitter:image');
    const domain = new URL(url).hostname;
    const favicon = `https://www.google.com/s2/favicons?domain=${domain}&sz=64`;

    return { title, description, ogImage, domain, favicon };
  } catch {
    const domain = new URL(url).hostname;
    return { domain, favicon: `https://www.google.com/s2/favicons?domain=${domain}&sz=64` };
  }
}

export async function extractPDFText(filePath: string): Promise<{ text: string; pageCount: number; author?: string }> {
  try {
    const pdfParse = require('pdf-parse');
    const dataBuffer = fs.readFileSync(filePath);
    const pdfData = await pdfParse(dataBuffer);
    return {
      text: pdfData.text.substring(0, 8000),
      pageCount: pdfData.numpages || 0,
      author: pdfData.info?.Author
    };
  } catch {
    return { text: '', pageCount: 0 };
  }
}

export function extractTextFromFile(
  filePath: string,
  mimeType?: string | null,
  originalName?: string | null
): { text: string; metadata: Record<string, any> } {
  try {
    const ext = path.extname(originalName || filePath).toLowerCase();
    const isTextLikeMime = typeof mimeType === 'string' && (
      mimeType.startsWith('text/') ||
      mimeType === 'application/json' ||
      mimeType === 'application/xml'
    );
    const textLikeExtensions = new Set([
      '.txt', '.md', '.markdown', '.csv', '.json', '.html', '.htm', '.xml', '.js', '.ts', '.tsx', '.jsx', '.css'
    ]);

    if (!isTextLikeMime && !textLikeExtensions.has(ext)) {
      return { text: '', metadata: {} };
    }

    const raw = fs.readFileSync(filePath, 'utf8');
    const normalized = raw
      .replace(/\r\n/g, '\n')
      .replace(/\t/g, '  ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();

    return {
      text: normalized.substring(0, 12000),
      metadata: {
        extracted_from: ext || mimeType || 'text',
        extracted_chars: normalized.length
      }
    };
  } catch {
    return { text: '', metadata: {} };
  }
}

export function extractYouTubeId(url: string): string | null {
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/
  ];
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  return null;
}

export async function extractYouTubeMetadata(url: string): Promise<{
  videoId: string;
  title?: string;
  description?: string;
  thumbnailUrl?: string;
}> {
  const videoId = extractYouTubeId(url);
  if (!videoId) throw new Error('Not a YouTube URL');

  try {
    const { data } = await axios.get('https://www.youtube.com/oembed', {
      params: { url, format: 'json' },
      timeout: 5000
    });
    return {
      videoId,
      title: data.title,
      description: data.description || data.author_name,
      thumbnailUrl: `https://img.youtube.com/vi/${videoId}/mqdefault.jpg`
    };
  } catch {
    return {
      videoId,
      thumbnailUrl: `https://img.youtube.com/vi/${videoId}/mqdefault.jpg`
    };
  }
}
