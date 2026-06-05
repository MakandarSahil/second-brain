'use client';
import { useState, useCallback } from 'react';
import api from '@/lib/api';
import { Item, SearchResponse } from '@/types';

export function useSearch() {
  const [items, setItems] = useState<Item[]>([]);
  const [keywordCount, setKeywordCount] = useState(0);
  const [semanticCount, setSemanticCount] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);

  const search = useCallback(async (query: string) => {
    if (!query.trim()) {
      setItems([]);
      setTotal(0);
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.get<SearchResponse>('/api/search', { params: { q: query } });
      setItems(data.items);
      setKeywordCount(data.keyword_count);
      setSemanticCount(data.semantic_count);
      setTotal(data.total);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  return { items, keywordCount, semanticCount, total, loading, search };
}
