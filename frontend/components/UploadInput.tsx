'use client';
import { useState, useRef, DragEvent } from 'react';
import api from '@/lib/api';
import { Item } from '@/types';
import { Upload, Loader2 } from 'lucide-react';

interface Props {
  onItemAdded: (item: Item) => void;
}

export default function UploadInput({ onItemAdded }: Props) {
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const fileRef = useRef<HTMLInputElement>(null);

  const upload = async (formData: FormData) => {
    setLoading(true);
    setStatus('idle');
    try {
      const { data } = await api.post('/api/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      onItemAdded(data.item);
      setText('');
      setStatus('success');
      setTimeout(() => setStatus('idle'), 2000);
    } catch (err) {
      setStatus('error');
      setTimeout(() => setStatus('idle'), 3000);
    } finally {
      setLoading(false);
    }
  };

  const handleTextSubmit = async () => {
    if (!text.trim()) return;
    const fd = new FormData();
    fd.append('text', text.trim());
    await upload(fd);
  };

  const handleFile = async (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    await upload(fd);
  };

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  };

  return (
    <div className="w-full">
      <div
        className={`border-2 border-dashed rounded-2xl transition-all ${
          dragging ? 'border-vault-accent bg-vault-accent/5' : 'border-vault-border bg-vault-surface'
        }`}
        onDragOver={e => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
      >
        <div className="p-4">
          <textarea
            value={text}
            onChange={e => setText(e.target.value)}
            placeholder="Paste a link, type a note, or drop any file here..."
            rows={3}
            className="w-full bg-transparent text-vault-text placeholder-vault-muted outline-none resize-none text-base"
            onKeyDown={e => {
              if (e.key === 'Enter' && e.metaKey) handleTextSubmit();
            }}
          />

          <div className="flex items-center justify-between mt-2">
            <div className="flex gap-2">
              <button
                onClick={() => fileRef.current?.click()}
                className="flex items-center gap-1.5 text-vault-muted hover:text-vault-text text-sm transition-colors px-3 py-1.5 rounded-lg hover:bg-vault-surface-2"
              >
                <Upload size={14} />
                Upload file
              </button>
              <span className="text-vault-border text-sm self-center">or drop anywhere</span>
            </div>

            <button
              onClick={handleTextSubmit}
              disabled={!text.trim() || loading}
              className="flex items-center gap-2 bg-vault-accent hover:bg-amber-500 text-black font-semibold rounded-lg px-4 py-2 text-sm transition-colors disabled:opacity-40"
            >
              {loading ? <Loader2 size={14} className="animate-spin" /> : null}
              {loading ? 'Saving...' : status === 'success' ? '✓ Saved!' : 'Save to Vault'}
            </button>
          </div>
        </div>
      </div>

      <input
        ref={fileRef}
        type="file"
        className="hidden"
        accept="image/*,video/*,audio/*,.pdf"
        onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); }}
      />

      {status === 'error' && (
        <p className="text-red-400 text-sm mt-2">Failed to save. Please try again.</p>
      )}
      <p className="text-vault-muted text-xs mt-2 text-center">⌘ + Enter to save</p>
    </div>
  );
}
