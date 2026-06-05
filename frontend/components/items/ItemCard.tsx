'use client';
import { Item } from '@/types';
import { formatDistanceToNow } from 'date-fns';
import { Link2, Image, Play, FileText, StickyNote, Music2 } from 'lucide-react';
import Badge from '@/components/ui/Badge';

interface Props {
  item: Item;
  onClick: (item: Item) => void;
}

const CATEGORY_ICONS: Record<string, any> = {
  Links: Link2, Images: Image, Videos: Play,
  PDFs: FileText, Notes: StickyNote, Audio: Music2,
};

const CATEGORY_COLORS: Record<string, string> = {
  Links: '#60A5FA', Images: '#34D399', Videos: '#A78BFA',
  PDFs: '#F87171', Notes: '#FBBF24', Audio: '#F472B6',
};

export default function ItemCard({ item, onClick }: Props) {
  const Icon = CATEGORY_ICONS[item.category] || FileText;
  const catColor = CATEGORY_COLORS[item.category] || '#6B6862';
  const isImage = item.type === 'image' && item.file_url;
  const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

  return (
    <div
      onClick={() => onClick(item)}
      className="group bg-vault-surface border border-vault-border rounded-xl overflow-hidden cursor-pointer hover:-translate-y-0.5 hover:shadow-[0_4px_16px_rgba(0,0,0,0.5),0_0_0_1px_rgba(240,165,0,0.15)] transition-all duration-200"
    >
      {isImage ? (
        <div className="h-40 overflow-hidden bg-vault-surface-2">
          <img src={`${apiBase}${item.file_url}`} alt={item.title}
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
