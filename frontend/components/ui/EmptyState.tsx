'use client';
import { cn } from '@/lib/utils';

interface Props {
  icon?: string;
  title: string;
  description: string;
  action?: { label: string; onClick: () => void };
  compact?: boolean;
  className?: string;
}

export default function EmptyState({ icon = '◆', title, description, action, compact, className }: Props) {
  return (
    <div className={cn('flex flex-col items-center justify-center text-center', compact ? 'py-12' : 'py-20', className)}>
      <div className="text-4xl mb-4 opacity-60">{icon}</div>
      <h3 className="font-display text-xl text-vault-text mb-2">{title}</h3>
      <p className="text-vault-text-2 text-sm max-w-md mb-6">{description}</p>
      {action && (
        <button
          onClick={action.onClick}
          className="bg-vault-accent text-black font-semibold rounded-lg px-5 py-2.5 text-sm hover:bg-vault-accent-hover transition-colors"
        >
          {action.label}
        </button>
      )}
    </div>
  );
}
