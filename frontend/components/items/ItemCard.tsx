'use client';
import { Item } from '@/types';
import { formatDistanceToNow } from 'date-fns';
import { Link2, Image, Play, FileText, StickyNote, Music2, Trash2 } from 'lucide-react';
import Badge from '@/components/ui/Badge';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

interface Props {
  item: Item;
  onClick: (item: Item) => void;
  onDelete?: (item: Item) => void;
}

const CATEGORY_ICONS: Record<string, any> = {
  Links: Link2, Images: Image, Videos: Play,
  PDFs: FileText, Notes: StickyNote, Audio: Music2,
};

const CATEGORY_COLORS: Record<string, string> = {
  Links: '#60A5FA', Images: '#34D399', Videos: '#A78BFA',
  PDFs: '#F87171', Notes: '#FBBF24', Audio: '#F472B6',
};

export default function ItemCard({ item, onClick, onDelete }: Props) {
  const Icon = CATEGORY_ICONS[item.category] || FileText;
  const catColor = CATEGORY_COLORS[item.category] || '#6B6862';
  const isImage = item.type === 'image' && item.file_url;
  const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
  const [fileSrc, setFileSrc] = useState<string | null>(null);

  useEffect(() => {
    if (!item.file_url) return;

    let cancelled = false;
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (cancelled) return;
      const token = session?.access_token;
      const baseUrl = `${apiBase}/api/files/${item.id}`;
      setFileSrc(token ? `${baseUrl}?access_token=${encodeURIComponent(token)}` : baseUrl);
    });

    return () => {
      cancelled = true;
    };
  }, [apiBase, item.file_url, item.id]);

  const handleOpen = () => onClick(item);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      handleOpen();
    }
  };

  const handleDeleteClick = (event: React.MouseEvent) => {
    event.stopPropagation();
    onDelete?.(item);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={handleOpen}
      onKeyDown={handleKeyDown}
      className="group relative w-full text-left bg-vault-surface border border-vault-border rounded-xl overflow-hidden cursor-pointer hover:-translate-y-0.5 hover:shadow-[0_4px_16px_rgba(0,0,0,0.5),0_0_0_1px_rgba(240,165,0,0.15)] focus:outline-none focus:ring-2 focus:ring-vault-accent/60 transition-all duration-200"
      aria-label={`Open ${item.title}`}
    >
      {onDelete && (
        <button
          type="button"
          onClick={handleDeleteClick}
          className="absolute top-3 right-3 z-10 inline-flex items-center justify-center w-8 h-8 rounded-full bg-black/55 border border-white/10 text-white/80 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 hover:bg-red-500/90 hover:text-white transition-all"
          aria-label={`Delete ${item.title}`}
          title="Delete item"
        >
          <Trash2 size={14} />
        </button>
      )}
      {isImage && fileSrc ? (
        <div className="h-40 overflow-hidden bg-vault-surface-2">
          <img src={fileSrc} alt={item.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
        </div>
      ) : (
        <div className="h-20 flex items-center justify-center bg-vault-surface-2" style={{ backgroundColor: `${catColor}10` }}>
          <Icon size={32} style={{ color: catColor, opacity: 0.6 }} />
        </div>
      )}

      <div className="p-4">
        <div className="flex items-center gap-1.5 mb-1.5">
          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: catColor }} />
          <span className="text-xs" style={{ color: catColor }}>{item.subcategory || item.category}</span>
          {item.match_type === 'semantic' && (
            <Badge variant="match" className="ml-auto">AI match</Badge>
          )}
        </div>

        <h3 className="font-display font-semibold text-sm text-vault-text leading-tight line-clamp-2 mb-1">
          {item.title}
        </h3>

        {item.description && (
          <p className="text-vault-text-2 text-xs line-clamp-3 mb-3 leading-relaxed">{item.description}</p>
        )}

        <div className="flex items-center justify-between">
          <div className="flex flex-wrap gap-1">
            {item.tags.slice(0, 3).map(tag => (
              <span key={tag} className="text-xs bg-vault-surface-3 border border-vault-border text-vault-text-2 px-2 py-0.5 rounded">
                {tag}
              </span>
            ))}
          </div>
          <span className="text-vault-text-3 text-xs shrink-0 ml-2">
            {formatDistanceToNow(new Date(item.created_at), { addSuffix: true })}
          </span>
        </div>
      </div>
    </div>
  );
}
