import Groq from 'groq-sdk';

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY! });

export async function generateEmbedding(text: string): Promise<number[] | null> {
  try {
    const response = await groq.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: [
        {
          role: 'system',
          content: 'You are a text embedding generator. Given any text, return ONLY a JSON array of 384 floating-point numbers representing the semantic embedding of the input text. No explanation, no markdown, no code fences — just raw JSON array.'
        },
        {
          role: 'user',
          content: `Generate embedding for: ${text.substring(0, 512)}`
        }
      ],
      temperature: 0.0,
      max_tokens: 1024,
      response_format: { type: 'json_object' }
    });

    const content = response.choices[0]?.message?.content;
    if (!content) return null;

    const parsed = JSON.parse(content);
    const embedding = Array.isArray(parsed) ? parsed : parsed.embedding || parsed.data || parsed.vector;
    if (!Array.isArray(embedding) || embedding.length !== 384) return null;

    return embedding.map((v: any) => Number(v));
  } catch (err) {
    console.warn('Groq embedding generation failed — semantic search degraded:', err);
    return null;
  }
}

export function buildEmbeddingText(
  title: string,
  description: string | null,
  tags: string[],
  subcategory?: string | null,
  category?: string,
  extractedText?: string
): string {
  return [title, description || '', ...tags, subcategory || '', category || '', extractedText || '']
    .filter(Boolean).join('\n');
}
