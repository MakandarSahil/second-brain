import Groq from 'groq-sdk';
import { AIAnalysisResult, ItemType } from '../types';
import fs from 'fs';

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY! });

const TEXT_MODEL = 'llama-3.3-70b-versatile';
const VISION_MODEL = 'llama-3.2-90b-vision-preview';
const CATEGORY_BY_TYPE: Record<ItemType, string> = {
  link: 'Links',
  image: 'Images',
  video: 'Videos',
  pdf: 'PDFs',
  note: 'Notes',
  audio: 'Audio'
};

const SYSTEM_PROMPT = `You are BrainBox's intelligent content organizer. Analyze the provided content and return ONLY a valid JSON object — no explanation, no markdown, no code fences, just raw JSON.

FIXED CATEGORIES (choose exactly one):
- "Links" — web URLs, articles, websites
- "Images" — photos, illustrations, screenshots, diagrams
- "Videos" — video content, YouTube links, clips
- "PDFs" — documents, reports, books, invoices, forms
- "Notes" — text, ideas, reminders, quotes, code snippets
- "Audio" — music, podcasts, voice notes, sound clips

SUBCATEGORY RULES:
- Invent a specific, descriptive subcategory (1-3 words)
- Examples: "Nature Photography", "Dev Tutorial", "Tax Invoice", "Book Summary", "Quick Idea", "Podcast Episode", "Product Receipt", "Research Paper", "Social Post", "Code Snippet"
- Be specific, not generic. "Article" is bad. "React Performance Article" is good.

TAGS RULES:
- Generate 6-10 highly specific, searchable tags
- Think about what the user will search for in 6 months
- Include: topic keywords, entities (people, places, brands), content type descriptors
- All lowercase, single words or short hyphenated phrases

OUTPUT FORMAT (strict):
{
  "category": "<fixed category>",
  "subcategory": "<specific subcategory>",
  "title": "<descriptive title, 10-70 characters, no quotes>",
  "description": "<2-3 sentences describing content, what it is, why it matters, key points>",
  "tags": ["tag1", "tag2", "tag3", ...]
}`;

interface AnalyzeContentInput {
  type: ItemType;
  rawContent: string;
  extractedText?: string;
  filePath?: string;
  fileName?: string | null;
  mimeType?: string | null;
  metadata?: Record<string, any>;
}

export async function analyzeContent(
  input: AnalyzeContentInput
): Promise<AIAnalysisResult> {
  if (input.type === 'image' && input.filePath && fs.existsSync(input.filePath)) {
    return analyzeImageContent(input.filePath, input);
  }
  return analyzeTextContent(input);
}

async function analyzeTextContent(input: AnalyzeContentInput): Promise<AIAnalysisResult> {
  const prompt = buildAnalysisPrompt(input);

  try {
    const response = await groq.chat.completions.create({
      model: TEXT_MODEL,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: prompt }
      ],
      temperature: 0.3,
      max_tokens: 600,
      response_format: { type: 'json_object' }
    });

    const text = response.choices[0]?.message?.content || '';
    return normalizeAIResult(JSON.parse(text), input);
  } catch (err) {
    console.error('Groq text analysis failed:', err);
    return getFallbackResult(input);
  }
}

async function analyzeImageContent(filePath: string, input: AnalyzeContentInput): Promise<AIAnalysisResult> {
  try {
    const imageBuffer = fs.readFileSync(filePath);
    const base64 = imageBuffer.toString('base64');
    const ext = filePath.split('.').pop()?.toLowerCase() || 'jpeg';
    const mediaType = ext === 'png' ? 'image/png'
      : ext === 'gif' ? 'image/gif'
      : ext === 'webp' ? 'image/webp'
      : 'image/jpeg';

    const response = await groq.chat.completions.create({
      model: VISION_MODEL,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        {
          role: 'user',
          content: [
            { type: 'text', text: buildImagePrompt(input) },
            { type: 'image_url', image_url: { url: `data:${mediaType};base64,${base64}` } }
          ]
        }
      ],
      temperature: 0.3,
      max_tokens: 600,
      response_format: { type: 'json_object' }
    });

    const text = response.choices[0]?.message?.content || '{}';
    return normalizeAIResult(JSON.parse(text.replace(/```json|```/g, '').trim()), input);
  } catch (err) {
    console.error('Groq vision analysis failed:', err);
    return getFallbackResult(input);
  }
}

function buildAnalysisPrompt(input: AnalyzeContentInput): string {
  const sections = [
    `Detected type: ${input.type}`,
    `Expected category: ${CATEGORY_BY_TYPE[input.type]}`,
    input.fileName ? `Filename: ${input.fileName}` : '',
    input.mimeType ? `MIME type: ${input.mimeType}` : '',
    input.rawContent ? `Original input:\n${input.rawContent.substring(0, 3000)}` : '',
    input.metadata && Object.keys(input.metadata).length
      ? `Known metadata:\n${JSON.stringify(input.metadata, null, 2).substring(0, 3000)}`
      : '',
    input.extractedText
      ? `Extracted text/content snippet:\n${input.extractedText.substring(0, 9000)}`
      : '',
    'Use the extracted text and metadata as the primary source of truth. Do not invent specifics that are not present.'
  ].filter(Boolean);

  return sections.join('\n\n');
}

function buildImagePrompt(input: AnalyzeContentInput): string {
  const sections = [
    'Detected type: image',
    'Expected category: Images',
    input.fileName ? `Filename: ${input.fileName}` : '',
    input.mimeType ? `MIME type: ${input.mimeType}` : '',
    input.metadata && Object.keys(input.metadata).length
      ? `Known metadata:\n${JSON.stringify(input.metadata, null, 2).substring(0, 1500)}`
      : '',
    'Analyze this image and return the JSON. Use the visible content as the primary source of truth.'
  ].filter(Boolean);

  return sections.join('\n\n');
}

function normalizeAIResult(result: any, input: AnalyzeContentInput): AIAnalysisResult {
  const fallback = getFallbackResult(input);
  const category = typeof result?.category === 'string' ? result.category.trim() : '';
  const subcategory = typeof result?.subcategory === 'string' ? result.subcategory.trim() : '';
  const title = typeof result?.title === 'string' ? result.title.trim() : '';
  const description = typeof result?.description === 'string' ? result.description.trim() : '';
  const tags = Array.isArray(result?.tags)
    ? result.tags
        .map((tag: unknown) => String(tag).trim().toLowerCase())
        .filter(Boolean)
        .slice(0, 10)
    : [];

  return {
    category: category || fallback.category,
    subcategory: subcategory || fallback.subcategory,
    title: clampTitle(title || fallback.title),
    description: description || fallback.description,
    tags: dedupeTags(tags.length ? tags : fallback.tags)
  };
}

function getFallbackResult(input: AnalyzeContentInput): AIAnalysisResult {
  const bestSource = input.extractedText?.trim() || input.rawContent?.trim() || input.fileName || 'Untitled';
  const title = deriveTitle(bestSource, input);
  const tags = deriveTags(input, bestSource);

  return {
    category: CATEGORY_BY_TYPE[input.type] || 'Notes',
    subcategory: deriveSubcategory(input),
    title,
    description: deriveDescription(input, bestSource),
    tags
  };
}

function deriveTitle(source: string, input: AnalyzeContentInput): string {
  if (input.fileName) {
    const fileBase = input.fileName.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
    if (fileBase) return clampTitle(fileBase);
  }

  if (input.type === 'link' || input.type === 'video') {
    try {
      const url = new URL(input.rawContent);
      return clampTitle(url.hostname.replace(/^www\./, ''));
    } catch {}
  }

  return clampTitle(source.split('\n')[0].trim() || 'Untitled');
}

function deriveDescription(input: AnalyzeContentInput, source: string): string {
  if (input.type === 'pdf' && input.extractedText) {
    return `PDF document analyzed from extracted text${input.fileName ? ` in ${input.fileName}` : ''}.`;
  }
  if ((input.type === 'link' || input.type === 'video') && input.rawContent) {
    return `Saved ${input.type} for future reference.`;
  }
  return source.substring(0, 180);
}

function deriveSubcategory(input: AnalyzeContentInput): string {
  switch (input.type) {
    case 'pdf':
      return 'Document';
    case 'link':
      return 'Web Link';
    case 'video':
      return 'Video Reference';
    case 'audio':
      return 'Audio Clip';
    case 'image':
      return 'Image';
    default:
      return 'General';
  }
}

function deriveTags(input: AnalyzeContentInput, source: string): string[] {
  const tags = new Set<string>([input.type]);
  if (input.fileName) {
    const ext = input.fileName.split('.').pop()?.toLowerCase();
    if (ext) tags.add(ext);
  }
  if (input.metadata?.domain) {
    tags.add(String(input.metadata.domain).replace(/^www\./, '').toLowerCase());
  }
  source
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(token => token.length >= 4)
    .slice(0, 5)
    .forEach(token => tags.add(token));
  return dedupeTags(Array.from(tags)).slice(0, 10);
}

function dedupeTags(tags: string[]): string[] {
  return Array.from(new Set(tags.map(tag => tag.trim().toLowerCase()).filter(Boolean)));
}

function clampTitle(title: string): string {
  return title.replace(/\s+/g, ' ').trim().substring(0, 70) || 'Untitled';
}
