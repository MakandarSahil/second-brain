import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';

const UPLOAD_DIR = process.env.UPLOAD_DIR || './uploads';

if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

export async function saveFile(
  buffer: Buffer,
  originalName: string,
  userId: string
): Promise<{ filePath: string; fileUrl: string }> {
  const ext = path.extname(originalName);
  const filename = `${userId}/${uuidv4()}${ext}`;
  const fullPath = path.join(UPLOAD_DIR, filename);

  const userDir = path.join(UPLOAD_DIR, userId);
  if (!fs.existsSync(userDir)) {
    fs.mkdirSync(userDir, { recursive: true });
  }

  fs.writeFileSync(fullPath, buffer);

  return {
    filePath: fullPath,
    fileUrl: `/api/files/${filename}`
  };
}

export async function deleteFile(filePath: string): Promise<void> {
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
}

export function readFileAsBase64(filePath: string): string {
  const buffer = fs.readFileSync(filePath);
  return buffer.toString('base64');
}
