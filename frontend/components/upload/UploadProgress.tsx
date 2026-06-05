'use client';

export default function UploadProgress({ status }: { status: string }) {
  return (
    <div className="mt-2">
      <div className="h-[3px] bg-vault-surface-3 rounded-full overflow-hidden">
        <div className="h-full bg-vault-accent rounded-full animate-[shimmer_1.5s_ease_infinite] w-1/3"
          style={{ backgroundImage: 'linear-gradient(90deg, transparent, rgba(240,165,0,0.4), transparent)', backgroundSize: '200% 100%', animation: 'shimmer 1.5s ease infinite' }} />
      </div>
      <p className="text-xs text-vault-text-3 mt-1">{status}</p>
    </div>
  );
}
