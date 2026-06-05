'use client';
import { useState, useEffect, Suspense } from 'react';
import { supabase } from '@/lib/supabase';
import api from '@/lib/api';
import { Item, Category } from '@/types';
import Header from '@/components/layout/Header';
import Sidebar from '@/components/layout/Sidebar';
import UploadInput from '@/components/upload/UploadInput';
import ItemGrid from '@/components/items/ItemGrid';
import ItemModal from '@/components/items/ItemModal';
import EmptyState from '@/components/ui/EmptyState';
import { ToastProvider } from '@/components/ui/Toast';
import { useToast } from '@/components/ui/Toast';

const ALL_CATEGORIES = ['All', 'Links', 'Images', 'Videos', 'PDFs', 'Notes', 'Audio'];

function DashboardContent() {
  const [items, setItems] = useState<Item[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [stats, setStats] = useState({ total_items: 0, total_storage_bytes: 0 });
  const [activeCategory, setActiveCategory] = useState('All');
  const [activeSubcategory, setActiveSubcategory] = useState('');
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);
  const [loading, setLoading] = useState(true);
  const [sort, setSort] = useState('newest');
  const { toast } = useToast();

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) window.location.href = '/login';
    });
  }, []);

  useEffect(() => {
    fetchItems();
  }, [activeCategory, activeSubcategory, sort]);

  useEffect(() => {
    fetchCategories();
  }, []);

  const fetchItems = async () => {
    setLoading(true);
    try {
      const params: any = { sort, limit: 24 };
      if (activeCategory !== 'All') params.category = activeCategory;
      if (activeSubcategory) params.subcategory = activeSubcategory;
      const { data } = await api.get('/api/items', { params });
      setItems(data.items);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const { data } = await api.get('/api/categories');
      setCategories(data.categories);
      setStats(data.stats);
    } catch (err) {}
  };

  const handleItemAdded = (item: Item) => {
    setItems(prev => [item, ...prev]);
    fetchCategories();
  };

  const handleCategorySelect = (name: string) => {
    setActiveCategory(name);
    setActiveSubcategory('');
  };

  const handleItemUpdate = (updated: Item) => {
    setItems(prev => prev.map(i => i.id === updated.id ? updated : i));
  };

  const handleDelete = async (item: Item) => {
    try {
      await api.delete(`/api/items/${item.id}`);
      setItems(prev => prev.filter(i => i.id !== item.id));
      setSelectedItem(prev => (prev?.id === item.id ? null : prev));
      fetchCategories();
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
      <Suspense><Header /></Suspense>
      <div className="flex">
        <Sidebar
          categories={categories}
          stats={stats}
          activeCategory={activeCategory}
          activeSubcategory={activeSubcategory}
          onSelectCategory={handleCategorySelect}
          onSelectSubcategory={setActiveSubcategory}
        />
        <main className="flex-1 min-w-0">
          <div className="max-w-content mx-auto px-4 lg:px-8 py-6">
            <div className="mb-8">
              <UploadInput onItemAdded={handleItemAdded} />
            </div>

            <div className="flex items-center justify-between mb-6">
              <div className="flex gap-2 overflow-x-auto pb-1">
                {ALL_CATEGORIES.map(cat => (
                  <button
                    key={cat}
                    onClick={() => handleCategorySelect(cat)}
                    className={`flex-shrink-0 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                      activeCategory === cat
                        ? 'bg-vault-accent text-black'
                        : 'bg-vault-surface border border-vault-border text-vault-text-2 hover:text-vault-text'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <select
                value={sort}
                onChange={e => setSort(e.target.value)}
                className="bg-vault-surface border border-vault-border rounded-lg px-3 py-2 text-sm text-vault-text outline-none"
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="az">A-Z</option>
              </select>
            </div>

            {items.length === 0 && !loading ? (
              activeCategory === 'All' ? (
                <EmptyState
                  icon="◆"
                  title="Your vault is empty"
                  description="Everything you save will appear here. Paste a link, drop a file, or type a note above."
                />
              ) : (
                <EmptyState
                  compact
                  title={`No ${activeCategory} yet`}
                  description={`Drop your first ${activeCategory.toLowerCase()} item above and it will appear here.`}
                />
              )
            ) : (
              <ItemGrid items={items} loading={loading} onItemClick={setSelectedItem} onItemDelete={handleDelete} />
            )}
          </div>
        </main>
      </div>

      {selectedItem && (
        <ItemModal
          item={selectedItem}
          onClose={() => setSelectedItem(null)}
          onDelete={handleModalDelete}
          onUpdate={handleItemUpdate}
        />
      )}
    </div>
  );
}

export default function DashboardPage() {
  return (
    <ToastProvider>
      <DashboardContent />
    </ToastProvider>
  );
}
