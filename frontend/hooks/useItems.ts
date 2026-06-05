'use client';
import { useState, useCallback } from 'react';
import api from '@/lib/api';
import { Item, ItemsResponse } from '@/types';

interface UseItemsOptions {
  category?: string;
  subcategory?: string;
  type?: string;
  sort?: string;
  limit?: number;
}

export function useItems() {
  const [items, setItems] = useState<Item[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);

  const fetchItems = useCallback(async (opts: UseItemsOptions = {}) => {
    setLoading(true);
    try {
      const { data } = await api.get<ItemsResponse>('/api/items', { params: opts });
      setItems(data.items);
      setTotal(data.total);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  const deleteItem = useCallback(async (id: string) => {
    await api.delete(`/api/items/${id}`);
    setItems(prev => prev.filter(i => i.id !== id));
    setTotal(prev => prev - 1);
  }, []);

  return { items, total, loading, fetchItems, setItems, deleteItem };
}
