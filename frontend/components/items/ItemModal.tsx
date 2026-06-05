'use client';
import { useEffect, useState } from 'react';
import { Item } from '@/types';
import { X, Trash2, ExternalLink, Copy, Edit3, Check, Download } from 'lucide-react';
import { formatDistanceToNow, format } from 'date-fns';
import api from '@/lib/api';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { supabase } from '@/lib/supabase';

interface Props {
  item: Item;
  onClose: () => void;
  onDelete: (id: string) => void;
  onUpdate?: (item: Item) => void;
}

export default function ItemModal({ item: initialItem, onClose, onDelete, onUpdate }: Props) {
  const [item, setItem] = useState(initialItem);
  const [editing, setEditing] = useState(false);
  const [tagInput, setTagInput] = useState('');
  const [tags, setTags] = useState(item.tags);
  const [deleting, setDeleting] = useState(false);
  const [secureFileUrl, setSecureFileUrl] = useState<string | null>(null);
  const { toast } = useToast();
  const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

  useEffect(() => {
    if (!item.file_url) return;

    let cancelled = false;
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (cancelled) return;
      const token = session?.access_token;
      const baseUrl = `${apiBase}/api/files/${item.id}`;
      setSecureFileUrl(token ? `${baseUrl}?access_token=${encodeURIComponent(token)}` : baseUrl);
    });

    return () => {
      cancelled = true;
    };
  }, [apiBase, item.file_url, item.id]);

  const inlineFileUrl = secureFileUrl;
  const downloadFileUrl = secureFileUrl ? `${secureFileUrl}&download=1` : null;

  const copyToClipboard = () => {
    navigator.clipboard.writeText(item.raw_content || item.title);
    toast('success', 'Copied to clipboard');
  };

  const handleDelete = async () => {
    if (!deleting) { setDeleting(true); return; }
    try {
      await api.delete(`/api/items/${item.id}`);
      onDelete(item.id);
      toast('success', 'Item deleted');
    } catch {
      toast('error', 'Failed to delete');
    }
  };

  const saveTags = async () => {
    try {
      const { data } = await api.patch(`/api/items/${item.id}`, { tags });
      setItem(data.item);
      onUpdate?.(data.item);
      setEditing(false);
      toast('success', 'Tags updated');
    } catch {
      toast('error', 'Failed to update tags');
    }
  };

  const addTag = () => {
    const t = tagInput.trim().toLowerCase();
    if (t && !tags.includes(t)) setTags([...tags, t]);
    setTagInput('');
  };

  const removeTag = (tag: string) => setTags(tags.filter(t => t !== tag));

  return (
    <div
      className="fixed inset-0 z-modal-backdrop flex items-center justify-center p-4 bg-black/70 animate-[backdropFadeIn_200ms_ease]"
      onClick={onClose}
    >
      <div
        className="bg-vault-surface border border-vault-border-2 rounded-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto animate-[modalSlideUp_200ms_ease] shadow-[0_20px_60px_rgba(0,0,0,0.7),0_0_0_1px_rgba(255,255,255,0.05)]"
        onClick={e => e.stopPropagation()}
      >
        <div className="p-6">
          <div className="flex items-start justify-between mb-4">
            <div className="flex items-center gap-2">
              <Badge variant="category" color={item.category === 'Images' ? '#34D399' : item.category === 'Links' ? '#60A5FA' : item.category === 'Videos' ? '#A78BFA' : item.category === 'PDFs' ? '#F87171' : item.category === 'Notes' ? '#FBBF24' : '#F472B6'}>
                {item.category} → {item.subcategory}
              </Badge>
            </div>
            <button onClick={onClose} className="text-vault-text-3 hover:text-vault-text p-1">
              <X size={18} />
            </button>
          </div>

          {item.type === 'image' && inlineFileUrl && (
            <img src={inlineFileUrl} alt={item.title}
              className="w-full rounded-xl mb-4 max-h-[320px] object-contain bg-vault-surface-2 cursor-pointer"
              onClick={() => window.open(inlineFileUrl, '_blank')} />
          )}

          <h2 className="font-display font-bold text-xl text-vault-text mb-2">{item.title}</h2>

          {item.description && (
            <p className="text-vault-text-2 text-sm leading-relaxed mb-4">{item.description}</p>
          )}

          {item.raw_content && item.type !== 'image' && (
            <div className="bg-vault-surface-2 rounded-lg p-3 mb-4">
              <p className="text-vault-text text-sm break-all font-mono">{item.raw_content}</p>
            </div>
          )}

          <div className="flex flex-wrap gap-1.5 mb-4">
            {(editing ? tags : item.tags).map(tag => (
              <span key={tag}
                className="inline-flex items-center gap-1 text-xs bg-vault-surface-3 border border-vault-border text-vault-text-2 px-2 py-1 rounded"
              >
                #{tag}
                {editing && (
                  <button onClick={() => removeTag(tag)} className="hover:text-vault-error ml-0.5">
                    <X size={10} />
                  </button>
                )}
              </span>
            ))}
            {editing && (
              <form onSubmit={e => { e.preventDefault(); addTag(); }} className="inline-flex">
                <input
                  value={tagInput}
                  onChange={e => setTagInput(e.target.value)}
                  placeholder="+ add tag"
                  className="w-20 text-xs bg-transparent border-b border-vault-border text-vault-text outline-none"
                />
              </form>
            )}
          </div>

          <p className="text-vault-text-3 text-xs mb-4">
            Saved {formatDistanceToNow(new Date(item.created_at), { addSuffix: true })} · {format(new Date(item.created_at), 'MMMM d, yyyy')}
          </p>

          <div className="flex gap-2">
            {item.type === 'link' && item.raw_content && (
              <a href={item.raw_content} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 bg-vault-accent text-black text-sm font-semibold px-4 py-2 rounded-lg hover:bg-vault-accent-hover transition-colors">
                <ExternalLink size={14} /> Open
              </a>
            )}
            {item.file_url && item.type !== 'image' && inlineFileUrl && (
              <a
                href={inlineFileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 bg-vault-accent text-black text-sm font-semibold px-4 py-2 rounded-lg hover:bg-vault-accent-hover transition-colors"
              >
                <ExternalLink size={14} /> Open file
              </a>
            )}
            {item.file_url && downloadFileUrl && (
              <a
                href={downloadFileUrl}
                className="inline-flex items-center gap-1.5 bg-vault-surface-2 border border-vault-border text-vault-text text-sm font-medium px-4 py-2 rounded-lg hover:bg-vault-surface-3 transition-colors"
              >
                <Download size={14} /> Download
              </a>
            )}
            <Button variant="secondary" onClick={copyToClipboard}>
              <Copy size={14} /> Copy
            </Button>
            {editing ? (
              <Button variant="primary" onClick={saveTags}>
                <Check size={14} /> Save Tags
              </Button>
            ) : (
              <Button variant="ghost" onClick={() => { setTags(item.tags); setEditing(true); }}>
                <Edit3 size={14} /> Edit Tags
              </Button>
            )}
            <Button variant="danger" className="ml-auto" onClick={handleDelete}>
              <Trash2 size={14} /> {deleting ? 'Confirm?' : 'Delete'}
            </Button>
          </div>
          {deleting && (
            <p className="text-vault-error text-xs mt-2">Delete this item? This cannot be undone.</p>
          )}
        </div>
      </div>
    </div>
  );
}
