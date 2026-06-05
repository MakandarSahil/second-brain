export type ItemType = 'link' | 'image' | 'video' | 'pdf' | 'note' | 'audio';

export interface Item {
  id: string;
  user_id: string;
  type: ItemType;
  category: string;
  subcategory: string | null;
  title: string;
  description: string | null;
  tags: string[];
  raw_content: string | null;
  file_path: string | null;
  file_url: string | null;
  metadata: Record<string, any>;
  embedding?: number[];
  created_at: string;
  updated_at: string;
}

export interface AIAnalysisResult {
  category: string;
  subcategory: string;
  title: string;
  description: string;
  tags: string[];
}

export interface AuthenticatedRequest extends Express.Request {
  userId?: string;
}
