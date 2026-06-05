import Groq from 'groq-sdk';

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY! });
const EMBEDDING_DIMENSION = 384;

export async function generateEmbedding(text: string): Promise<number[] | null> {
  const normalizedInput = text.trim();
  if (!normalizedInput) return null;

  try {
    const response = await groq.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: [
        {
          role: 'system',
          content: `You generate semantic embeddings. Return ONLY valid JSON in this exact shape: {"embedding":[384 floating-point numbers]}. The embedding must contain exactly ${EMBEDDING_DIMENSION} numbers and no extra keys.`
        },
        {
          role: 'user',
          content: `Generate an embedding for this text:\n${normalizedInput.substring(0, 4000)}`
        }
      ],
      temperature: 0.0,
      max_tokens: 1024,
      response_format: { type: 'json_object' }
    });

    const content = response.choices[0]?.message?.content;
    if (!content) return hashTextToEmbedding(normalizedInput);

    const parsed = JSON.parse(content);
    const embedding = Array.isArray(parsed) ? parsed : parsed.embedding || parsed.data || parsed.vector;
    if (!Array.isArray(embedding) || embedding.length !== EMBEDDING_DIMENSION) {
      return hashTextToEmbedding(normalizedInput);
    }

    const numericEmbedding = embedding.map((v: any) => Number(v));
    if (numericEmbedding.some(v => !Number.isFinite(v))) {
      return hashTextToEmbedding(normalizedInput);
    }

    return normalizeVector(numericEmbedding);
  } catch (err) {
    console.warn('Groq embedding generation failed — semantic search degraded:', err);
    return hashTextToEmbedding(normalizedInput);
  }
}

export function buildEmbeddingText(
  title: string,
  description: string | null,
  tags: string[],
  subcategory?: string | null,
  category?: string,
  extractedText?: string,
  rawContent?: string
): string {
  return [title, description || '', ...tags, subcategory || '', category || '', rawContent || '', extractedText || '']
    .filter(Boolean).join('\n');
}

function hashTextToEmbedding(text: string): number[] {
  const vector = new Array<number>(EMBEDDING_DIMENSION).fill(0);
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, ' ')
    .split(/\s+/)
    .filter(token => token.length >= 2)
    .slice(0, 2048);

  if (!tokens.length) {
    return vector;
  }

  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    applyTokenToVector(vector, token, 1);

    if (index < tokens.length - 1) {
      applyTokenToVector(vector, `${token}_${tokens[index + 1]}`, 0.7);
    }
  }

  return normalizeVector(vector);
}

function applyTokenToVector(vector: number[], token: string, weight: number): void {
  const primary = hashString(token) % EMBEDDING_DIMENSION;
  const secondary = hashString(`secondary:${token}`) % EMBEDDING_DIMENSION;
  vector[primary] += weight;
  vector[secondary] -= weight * 0.5;
}

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

function normalizeVector(vector: number[]): number[] {
  const magnitude = Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0));
  if (!magnitude) return vector;
  return vector.map(value => Number((value / magnitude).toFixed(6)));
}
