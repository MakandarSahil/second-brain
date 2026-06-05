'use client';
import { cn } from '@/lib/utils';
import { Loader2 } from 'lucide-react';

interface Props extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}

export default function Button({ variant = 'primary', size = 'md', loading, children, className, disabled, ...props }: Props) {
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center gap-2 font-semibold rounded-lg transition-all duration-150 disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.98]',
        variant === 'primary' && 'bg-vault-accent text-black hover:bg-vault-accent-hover',
        variant === 'secondary' && 'bg-vault-surface-2 border border-vault-border text-vault-text hover:bg-vault-surface-3',
        variant === 'danger' && 'bg-red-500/10 border border-red-500/20 text-vault-error hover:bg-red-500/20',
        variant === 'ghost' && 'text-vault-text-2 hover:text-vault-text hover:bg-vault-surface-2',
        size === 'sm' && 'px-3 py-1.5 text-xs',
        size === 'md' && 'px-4 py-2 text-sm',
        size === 'lg' && 'px-6 py-3 text-base',
        className
      )}
      disabled={disabled || loading}
      {...props}
    >
      {loading && <Loader2 size={14} className="animate-spin" />}
      {children}
    </button>
  );
}
