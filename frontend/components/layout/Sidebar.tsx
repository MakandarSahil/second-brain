'use client';
import { cn, formatBytes } from '@/lib/utils';
import { Category } from '@/types';
import { Link2, Image, Play, FileText, StickyNote, Music2, ChevronRight } from 'lucide-react';

const CATEGORIES = [
  { name: 'Links', icon: Link2, color: 'var(--cat-links)' },
  { name: 'Images', icon: Image, color: 'var(--cat-images)' },
  { name: 'Videos', icon: Play, color: 'var(--cat-videos)' },
  { name: 'PDFs', icon: FileText, color: 'var(--cat-pdfs)' },
  { name: 'Notes', icon: StickyNote, color: 'var(--cat-notes)' },
  { name: 'Audio', icon: Music2, color: 'var(--cat-audio)' },
];

interface Props {
  categories: Category[];
  stats: { total_items: number; total_storage_bytes: number };
  activeCategory: string;
  activeSubcategory?: string;
  onSelectCategory: (name: string) => void;
  onSelectSubcategory: (name: string) => void;
}

export default function Sidebar({ categories, stats, activeCategory, activeSubcategory, onSelectCategory, onSelectSubcategory }: Props) {
  const allCount = categories.reduce((sum, c) => sum + c.total, 0);

  return (
    <aside className="w-[240px] flex-shrink-0 bg-vault-surface border-r border-vault-border h-[calc(100vh-56px)] sticky top-14 overflow-y-auto p-3 hidden lg:block">
      <button
        onClick={() => onSelectCategory('All')}
        className={cn(
          'w-full flex items-center gap-3 h-9 px-3 rounded-lg text-sm transition-colors',
          activeCategory === 'All' ? 'bg-vault-accent-muted text-vault-accent border-l-2 border-vault-accent' : 'text-vault-text-2 hover:text-vault-text hover:bg-vault-surface-2'
        )}
      >
        <span className="flex-1 text-left">All Items</span>
        <span className="text-xs text-vault-text-3">{allCount}</span>
      </button>

      <div className="mt-1 space-y-0.5">
        {CATEGORIES.map(({ name, icon: Icon, color }) => {
          const catData = categories.find(c => c.name === name);
          return (
            <button
              key={name}
              onClick={() => onSelectCategory(name)}
              className={cn(
                'w-full flex items-center gap-3 h-9 px-3 rounded-lg text-sm transition-colors',
                activeCategory === name ? 'bg-vault-accent-muted text-vault-accent border-l-2 border-vault-accent' : 'text-vault-text-2 hover:text-vault-text hover:bg-vault-surface-2'
              )}
            >
              <Icon size={16} style={{ color }} />
              <span className="flex-1 text-left">{name}</span>
              <span className="text-xs text-vault-text-3">{catData?.total || 0}</span>
            </button>
          );
        })}
      </div>

      {activeCategory !== 'All' && (() => {
        const catData = categories.find(c => c.name === activeCategory);
        if (!catData?.subcategories?.length) return null;
        return (
          <div className="mt-3 pt-3 border-t border-vault-border">
            <p className="text-xs text-vault-text-3 uppercase tracking-wider px-3 mb-1">Subcategories</p>
            {catData.subcategories.map(sub => (
              <button
                key={sub.name}
                onClick={() => onSelectSubcategory(sub.name)}
                className={cn(
                  'w-full flex items-center gap-2 h-8 px-3 rounded-lg text-xs transition-colors',
                  activeSubcategory === sub.name ? 'text-vault-accent bg-vault-accent-muted' : 'text-vault-text-2 hover:text-vault-text hover:bg-vault-surface-2'
                )}
              >
                <ChevronRight size={12} />
                <span className="flex-1 text-left">{sub.name}</span>
                <span className="text-vault-text-3">{sub.count}</span>
              </button>
            ))}
          </div>
        );
      })()}

      <div className="mt-4 pt-4 border-t border-vault-border px-3">
        <p className="text-xs text-vault-text-3">{stats.total_items} items</p>
        <p className="text-xs text-vault-text-3">{formatBytes(stats.total_storage_bytes)} used</p>
      </div>
    </aside>
  );
}
