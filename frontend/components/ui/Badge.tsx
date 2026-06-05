'use client';
import { cn } from '@/lib/utils';

interface Props {
  children: React.ReactNode;
  variant?: 'default' | 'category' | 'match';
  color?: string;
  className?: string;
}

export default function Badge({ children, variant = 'default', color, className }: Props) {
  return (
    <span
      className={cn(
        'inline-flex items-center px-2 py-0.5 text-xs rounded font-medium',
        variant === 'default' && 'bg-vault-surface-3 border border-vault-border text-vault-text-2',
        variant === 'match' && 'bg-teal-500/10 border border-teal-500/20 text-teal-400',
        variant === 'category' && 'border',
        className
      )}
      style={variant === 'category' && color ? { backgroundColor: `${color}20`, borderColor: `${color}30`, color } : undefined}
    >
      {children}
    </span>
  );
}
