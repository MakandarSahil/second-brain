'use client';
import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Search } from 'lucide-react';

export default function SearchBar() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(searchParams.get('q') || '');

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      router.push(`/search?q=${encodeURIComponent(query.trim())}`);
    }
  };

  return (
    <form onSubmit={handleSearch} className="relative w-full max-w-lg">
      <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-vault-muted" />
      <input
        value={query}
        onChange={e => setQuery(e.target.value)}
        placeholder="Search your vault..."
        className="w-full bg-vault-surface border border-vault-border rounded-xl pl-9 pr-4 py-2.5 text-vault-text placeholder-vault-muted outline-none focus:border-vault-accent/60 transition-colors text-sm"
      />
    </form>
  );
}
