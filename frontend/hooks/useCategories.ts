'use client';
import { useState, useCallback } from 'react';
import api from '@/lib/api';
import { Category, CategoriesResponse } from '@/types';

export function useCategories() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [stats, setStats] = useState({ total_items: 0, total_storage_bytes: 0 });
  const [loading, setLoading] = useState(false);

  const fetchCategories = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<CategoriesResponse>('/api/categories');
      setCategories(data.categories);
      setStats(data.stats);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  return { categories, stats, loading, fetchCategories };
}
