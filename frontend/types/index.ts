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
  file_url: string | null;
  file_name?: string | null;
  mime_type?: string | null;
  metadata: Record<string, any>;
  created_at: string;
  updated_at: string;
  match_type?: 'keyword' | 'semantic';
}

export interface Category {
  name: string;
  total: number;
  subcategories: { name: string; count: number; latest: string }[];
}

export interface CategoriesResponse {
  categories: Category[];
  stats: { total_items: number; total_storage_bytes: number };
}

export interface ItemsResponse {
  items: Item[];
  total: number;
  limit: number;
  offset: number;
}

export interface SearchResponse {
  items: Item[];
  query: string;
  keyword_count: number;
  semantic_count: number;
  total: number;
}
