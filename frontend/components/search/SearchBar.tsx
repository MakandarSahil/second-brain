'use client';
import { useState, useRef, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Search } from 'lucide-react';
import api from '@/lib/api';
import { Item } from '@/types';

export default function SearchBar() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [preview, setPreview] = useState<Item[]>([]);
  const [showPreview, setShowPreview] = useState(false);
  const [selectedIdx, setSelectedIdx] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const listboxId = 'search-preview-listbox';
  const debounceRef = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const onKey = (e: KeyboardEvent) => {
        if (e.key === '/' && document.activeElement !== inputRef.current) {
          e.preventDefault();
          inputRef.current?.focus();
        }
      };
      window.addEventListener('keydown', onKey);
      return () => window.removeEventListener('keydown', onKey);
    }
  }, []);

  const handleChange = (value: string) => {
    setQuery(value);
    setSelectedIdx(-1);

    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (value.trim().length < 2) {
      setPreview([]);
      setShowPreview(false);
      return;
    }

    debounceRef.current = setTimeout(async () => {
      try {
        const { data } = await api.get('/api/search', { params: { q: value, limit: 5 } });
        setPreview(data.items);
        setShowPreview(data.items.length > 0);
      } catch {
        setPreview([]);
      }
    }, 300);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      setShowPreview(false);
      router.push(`/search?q=${encodeURIComponent(query.trim())}`);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!showPreview || !preview.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIdx(i => Math.min(i + 1, preview.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIdx(i => Math.max(i - 1, -1));
    } else if (e.key === 'Enter' && selectedIdx >= 0) {
      e.preventDefault();
      setShowPreview(false);
      router.push(`/search?q=${encodeURIComponent(query.trim())}`);
    } else if (e.key === 'Escape') {
      setShowPreview(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="relative w-full max-w-[480px]" onBlur={() => setTimeout(() => setShowPreview(false), 200)}>
      <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-vault-text-3" />
      <input
        ref={inputRef}
        value={query}
        onChange={e => handleChange(e.target.value)}
        onFocus={() => preview.length > 0 && setShowPreview(true)}
        onKeyDown={handleKeyDown}
        placeholder="Search your vault..."
        role="combobox"
        aria-expanded={showPreview}
        aria-controls={showPreview ? listboxId : undefined}
        aria-autocomplete="list"
        aria-activedescendant={selectedIdx >= 0 ? `search-preview-option-${selectedIdx}` : undefined}
        className="w-full bg-vault-surface border border-vault-border rounded-lg pl-9 pr-4 py-2 text-vault-text placeholder-vault-text-3 outline-none focus:border-vault-accent focus:shadow-[0_0_0_3px_rgba(240,165,0,0.15)] transition-all text-sm"
      />
      {showPreview && (
        <div id={listboxId} role="listbox" className="absolute top-full mt-1 left-0 right-0 bg-vault-surface border border-vault-border rounded-xl shadow-lg overflow-hidden z-50">
          {preview.map((item, i) => (
            <button
              key={item.id}
              id={`search-preview-option-${i}`}
              role="option"
              aria-selected={i === selectedIdx}
              type="button"
              className={`w-full flex items-center gap-3 px-4 py-2.5 text-left text-sm transition-colors ${i === selectedIdx ? 'bg-vault-surface-2 text-vault-text' : 'text-vault-text-2 hover:bg-vault-surface-2 hover:text-vault-text'}`}
              onMouseDown={() => { setShowPreview(false); router.push(`/search?q=${encodeURIComponent(query.trim() || item.title)}`); }}
            >
              <span className="truncate flex-1">{item.title}</span>
              <span className="text-xs text-vault-text-3 shrink-0">{item.category}</span>
            </button>
          ))}
        </div>
      )}
    </form>
  );
}
