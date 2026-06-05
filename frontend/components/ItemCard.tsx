'use client';
import { Item } from '@/types';
import { formatDistanceToNow } from 'date-fns';
import { ExternalLink, FileText, Image, Video, Music, File } from 'lucide-react';

interface Props {
  item: Item;
  onClick: (item: Item) => void;
}

const CATEGORY_ICONS: Record<string, any> = {
  Links: ExternalLink,
  Images: Image,
  Videos: Video,
  PDFs: FileText,
  Notes: FileText,
  Audio: Music,
};

const CATEGORY_COLORS: Record<string, string> = {
  Links: 'text-blue-400',
  Images: 'text-emerald-400',
  Videos: 'text-purple-400',
  PDFs: 'text-red-400',
  Notes: 'text-amber-400',
  Audio: 'text-pink-400',
};

export default function ItemCard({ item, onClick }: Props) {
  const Icon = CATEGORY_ICONS[item.category] || File;
  const colorClass = CATEGORY_COLORS[item.category] || 'text-vault-muted';

  const isImage = item.type === 'image' && item.file_url;
  const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

  return (
    <div
      onClick={() => onClick(item)}
      className="bg-vault-surface border border-vault-border rounded-xl overflow-hidden cursor-pointer hover:border-vault-accent/40 hover:-translate-y-0.5 transition-all duration-200 group"
    >
      {isImage && (
        <div className="h-40 overflow-hidden bg-vault-surface-2">
          <img
            src={`${apiBase}${item.file_url}`}
            alt={item.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        </div>
      )}

      <div className="p-4">
        <div className="flex items-start gap-2 mb-2">
          <Icon size={14} className={`${colorClass} mt-0.5 flex-shrink-0`} />
          <div className="flex-1 min-w-0">
            <h3 className="text-vault-text font-medium text-sm leading-tight line-clamp-2">
              {item.title}
            </h3>
          </div>
        </div>

        {item.description && (
          <p className="text-vault-muted text-xs line-clamp-2 mb-3 leading-relaxed">
            {item.description}
          </p>
        )}

        <div className="flex items-center justify-between">
          <div className="flex flex-wrap gap-1">
            {item.tags.slice(0, 3).map(tag => (
              <span key={tag} className="text-xs bg-vault-surface-2 text-vault-muted px-2 py-0.5 rounded-full">
                {tag}
              </span>
            ))}
          </div>
          <span className="text-vault-muted text-xs flex-shrink-0 ml-2">
            {formatDistanceToNow(new Date(item.created_at), { addSuffix: true })}
          </span>
        </div>

        {item.subcategory && (
          <div className="mt-2 pt-2 border-t border-vault-border">
            <span className={`text-xs ${colorClass}`}>{item.subcategory}</span>
          </div>
        )}
      </div>
    </div>
  );
}
