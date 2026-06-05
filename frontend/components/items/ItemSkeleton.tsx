'use client';
import { cn } from '@/lib/utils';

interface Props {
  count?: number;
}

export default function ItemSkeleton({ count = 8 }: Props) {
  return (
    <>
      {[...Array(count)].map((_, i) => (
        <div key={i} className="bg-vault-surface border border-vault-border rounded-xl overflow-hidden animate-pulse">
          <div className="h-40 bg-vault-surface-2" />
          <div className="p-4 space-y-3">
            <div className="h-3 bg-vault-surface-2 rounded w-1/3" />
            <div className="h-4 bg-vault-surface-2 rounded w-3/4" />
            <div className="h-3 bg-vault-surface-2 rounded w-full" />
            <div className="h-3 bg-vault-surface-2 rounded w-2/3" />
            <div className="flex gap-1">
              <div className="h-5 bg-vault-surface-2 rounded w-12" />
              <div className="h-5 bg-vault-surface-2 rounded w-16" />
              <div className="h-5 bg-vault-surface-2 rounded w-10" />
            </div>
          </div>
        </div>
      ))}
    </>
  );
}
