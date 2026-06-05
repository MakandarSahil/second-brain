'use client';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import SearchBar from '@/components/search/SearchBar';
import { LogOut, User } from 'lucide-react';

export default function Header() {
  const router = useRouter();

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push('/login');
  };

  return (
    <header className="sticky top-0 z-header bg-[rgba(12,14,20,0.85)] backdrop-blur-[12px] border-b border-vault-border">
      <div className="max-w-content mx-auto px-4 lg:px-8 h-14 flex items-center gap-4">
        <span className="text-vault-accent font-display font-bold text-lg tracking-wide">◆ BrainBox</span>
        <SearchBar />
        <div className="ml-auto flex items-center gap-2">
          <button
            onClick={handleLogout}
            className="text-vault-text-3 hover:text-vault-text transition-colors p-2 rounded-lg hover:bg-vault-surface-2"
            title="Sign out"
          >
            <LogOut size={18} />
          </button>
        </div>
      </div>
    </header>
  );
}
