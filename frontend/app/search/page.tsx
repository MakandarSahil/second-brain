'use client';
import { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import api from '@/lib/api';
import { Item, SearchResponse } from '@/types';
import Header from '@/components/layout/Header';
import ItemGrid from '@/components/items/ItemGrid';
import ItemModal from '@/components/items/ItemModal';
import EmptyState from '@/components/ui/EmptyState';
import Button from '@/components/ui/Button';
import { ToastProvider, useToast } from '@/components/ui/Toast';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

function SearchResults() {
  const searchParams = useSearchParams();
  const query = searchParams.get('q') || '';
  const [items, setItems] = useState<Item[]>([]);
  const [keywordCount, setKeywordCount] = useState(0);
  const [semanticCount, setSemanticCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);
  const [filter, setFilter] = useState<'all' | 'keyword' | 'semantic'>('all');
  const router = useRouter();
  const { toast } = useToast();

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) router.push('/login');
    });
  }, []);

  useEffect(() => {
    if (query) runSearch();
    else setItems([]);
  }, [query]);

  const runSearch = async () => {
    setLoading(true);
    try {
      const { data } = await api.get<SearchResponse>('/api/search', { params: { q: query } });
      setItems(data.items);
      setKeywordCount(data.keyword_count);
      setSemanticCount(data.semantic_count);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const filteredItems = items.filter(i => {
    if (filter === 'keyword') return i.match_type === 'keyword';
    if (filter === 'semantic') return i.match_type === 'semantic';
    return true;
  });

  const handleDelete = async (item: Item) => {
    try {
      await api.delete(`/api/items/${item.id}`);
      setItems(prev => prev.filter(i => i.id !== item.id));
      setSelectedItem(prev => (prev?.id === item.id ? null : prev));
      toast('success', 'Item deleted');
    } catch {
      toast('error', 'Failed to delete item');
    }
  };

  const handleModalDelete = async (id: string) => {
    const item = items.find(i => i.id === id) || selectedItem;
    if (!item) return;
    await handleDelete(item);
  };

  return (
    <div className="min-h-screen bg-vault-bg">
      <Header />
      <div className="max-w-content mx-auto px-4 lg:px-8 py-6">
        <div className="mb-6">
          <h2 className="font-display font-bold text-2xl text-vault-text">
            Results for &quot;{query}&quot;
          </h2>
          {items.length > 0 && !loading && (
            <p className="text-vault-text-2 text-sm mt-1">
              {keywordCount} keyword · {semanticCount} AI matches
            </p>
          )}
        </div>

        {items.length > 0 && (
          <div className="flex gap-2 mb-6">
            {(['all', 'keyword', 'semantic'] as const).map(f => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  filter === f
                    ? 'bg-vault-accent text-black'
                    : 'bg-vault-surface border border-vault-border text-vault-text-2 hover:text-vault-text'
                }`}
              >
                {f === 'all' && `All (${items.length})`}
                {f === 'keyword' && `Keyword (${keywordCount})`}
                {f === 'semantic' && `AI Matches (${semanticCount})`}
              </button>
            ))}
          </div>
        )}

        {!loading && filteredItems.length === 0 ? (
          <EmptyState
            icon="🔍"
            title={`No results for "${query}"`}
            description="Try a different keyword, or your item might not be saved yet."
            action={query ? { label: 'Clear search', onClick: () => router.push('/dashboard') } : undefined}
          />
        ) : (
          <ItemGrid items={filteredItems} loading={loading} onItemClick={setSelectedItem} onItemDelete={handleDelete} />
        )}
      </div>

      {selectedItem && (
        <ItemModal item={selectedItem} onClose={() => setSelectedItem(null)} onDelete={handleModalDelete} />
      )}
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense>
      <ToastProvider>
        <SearchResults />
      </ToastProvider>
    </Suspense>
  );
}
