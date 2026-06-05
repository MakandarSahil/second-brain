import Groq from 'groq-sdk';
import { AIAnalysisResult, ItemType } from '../types';
import fs from 'fs';

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY! });

const TEXT_MODEL = 'llama-3.3-70b-versatile';
const VISION_MODEL = 'llama-3.2-90b-vision-preview';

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

export async function analyzeContent(
  type: ItemType,
  rawContent: string,
  filePath?: string
): Promise<AIAnalysisResult> {
  if (type === 'image' && filePath && fs.existsSync(filePath)) {
    return analyzeImageContent(filePath);
  }
  return analyzeTextContent(type, rawContent);
}

async function analyzeTextContent(type: ItemType, rawContent: string): Promise<AIAnalysisResult> {
  try {
    const response = await groq.chat.completions.create({
      model: TEXT_MODEL,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: `Content type: ${type}\n\nContent:\n${rawContent.substring(0, 4000)}` }
      ],
      temperature: 0.3,
      max_tokens: 600,
      response_format: { type: 'json_object' }
    });

    const text = response.choices[0]?.message?.content || '';
    return JSON.parse(text) as AIAnalysisResult;
  } catch (err) {
    console.error('Groq text analysis failed:', err);
    return getFallbackResult(type, rawContent);
  }
}

async function analyzeImageContent(filePath: string): Promise<AIAnalysisResult> {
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
            { type: 'text', text: 'Content type: image\n\nAnalyze this image and return the JSON.' },
            { type: 'image_url', image_url: { url: `data:${mediaType};base64,${base64}` } }
          ]
        }
      ],
      temperature: 0.3,
      max_tokens: 600,
      response_format: { type: 'json_object' }
    });

    const text = response.choices[0]?.message?.content || '{}';
    return JSON.parse(text.replace(/```json|```/g, '').trim()) as AIAnalysisResult;
  } catch (err) {
    console.error('Groq vision analysis failed:', err);
    return getFallbackResult('image', filePath);
  }
}

function getFallbackResult(type: ItemType, rawContent: string): AIAnalysisResult {
  const map: Record<ItemType, string> = {
    link: 'Links', image: 'Images', video: 'Videos',
    pdf: 'PDFs', note: 'Notes', audio: 'Audio'
  };
  return {
    category: map[type] || 'Notes',
    subcategory: 'General',
    title: rawContent.substring(0, 60) || 'Untitled',
    description: '',
    tags: [type]
  };
}
