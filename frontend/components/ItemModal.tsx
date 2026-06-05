'use client';
import { Item } from '@/types';
import { X, Trash2, ExternalLink, Copy } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

interface Props {
  item: Item;
  onClose: () => void;
  onDelete: (id: string) => void;
}

export default function ItemModal({ item, onClose, onDelete }: Props) {
  const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

  const copyToClipboard = () => {
    navigator.clipboard.writeText(item.raw_content || item.title);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-vault-surface border border-vault-border rounded-2xl w-full max-w-lg max-h-[80vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="p-6">
          <div className="flex items-start justify-between mb-4">
            <div>
              <span className="text-xs text-vault-muted bg-vault-surface-2 px-2 py-1 rounded-full">
                {item.category} → {item.subcategory}
              </span>
            </div>
            <button onClick={onClose} className="text-vault-muted hover:text-vault-text">
              <X size={18} />
            </button>
          </div>

          <h2 className="font-display text-xl text-vault-text mb-2">{item.title}</h2>

          {item.description && (
            <p className="text-vault-muted text-sm leading-relaxed mb-4">{item.description}</p>
          )}

          {item.type === 'image' && item.file_url && (
            <img
              src={`${apiBase}${item.file_url}`}
              alt={item.title}
              className="w-full rounded-xl mb-4 max-h-64 object-contain bg-vault-surface-2"
            />
          )}

          {item.raw_content && item.type !== 'image' && (
            <div className="bg-vault-surface-2 rounded-lg p-3 mb-4">
              <p className="text-vault-text text-sm break-all">{item.raw_content.substring(0, 500)}</p>
            </div>
          )}

          <div className="flex flex-wrap gap-1.5 mb-4">
            {item.tags.map(tag => (
              <span key={tag} className="text-xs bg-vault-surface-2 text-vault-muted px-2 py-1 rounded-full">
                #{tag}
              </span>
            ))}
          </div>

          <p className="text-vault-muted text-xs mb-4">
            Saved {formatDistanceToNow(new Date(item.created_at), { addSuffix: true })}
          </p>

          <div className="flex gap-2">
            {item.type === 'link' && item.raw_content && (
              <a
                href={item.raw_content}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 bg-vault-accent text-black text-sm font-medium px-4 py-2 rounded-lg hover:bg-amber-500 transition-colors"
              >
                <ExternalLink size={14} />
                Open Link
              </a>
            )}
            <button
              onClick={copyToClipboard}
              className="flex items-center gap-1.5 bg-vault-surface-2 text-vault-text text-sm px-4 py-2 rounded-lg hover:bg-vault-border transition-colors"
            >
              <Copy size={14} />
              Copy
            </button>
            <button
              onClick={() => onDelete(item.id)}
              className="flex items-center gap-1.5 bg-red-500/10 text-red-400 text-sm px-4 py-2 rounded-lg hover:bg-red-500/20 transition-colors ml-auto"
            >
              <Trash2 size={14} />
              Delete
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
