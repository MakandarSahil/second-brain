'use client';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    const { error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      setError(error.message);
      setLoading(false);
    } else {
      router.push('/dashboard');
    }
  };

  return (
    <div className="min-h-screen bg-vault-bg flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="font-display text-4xl text-vault-text mb-2">BrainBox</h1>
          <p className="text-vault-muted">Your personal second brain</p>
        </div>

        <div className="bg-vault-surface border border-vault-border rounded-2xl p-8">
          <h2 className="font-display text-2xl text-vault-text mb-6">Sign in</h2>

          {error && (
            <div className="bg-red-500/10 border border-red-500/30 text-red-400 rounded-lg p-3 mb-4 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="text-vault-muted text-sm block mb-1">Email</label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                className="w-full bg-vault-surface-2 border border-vault-border rounded-lg px-4 py-3 text-vault-text outline-none focus:border-vault-accent transition-colors"
                placeholder="you@example.com"
              />
            </div>

            <div>
              <label className="text-vault-muted text-sm block mb-1">Password</label>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                className="w-full bg-vault-surface-2 border border-vault-border rounded-lg px-4 py-3 text-vault-text outline-none focus:border-vault-accent transition-colors"
                placeholder="••••••••"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-vault-accent hover:bg-amber-500 text-black font-semibold rounded-lg py-3 transition-colors disabled:opacity-50"
            >
              {loading ? 'Signing in...' : 'Sign in'}
            </button>
          </form>

          <p className="text-vault-muted text-sm text-center mt-6">
            No account?{' '}
            <Link href="/signup" className="text-vault-accent hover:underline">
              Sign up
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
