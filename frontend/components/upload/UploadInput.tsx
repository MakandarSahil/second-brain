'use client';
import { useState, useRef, useEffect, DragEvent } from 'react';
import api from '@/lib/api';
import { Item } from '@/types';
import { Upload, Loader2 } from 'lucide-react';
import UploadProgress from './UploadProgress';
import { useToast } from '@/components/ui/Toast';

const PLACEHOLDERS = [
  'Paste a link...',
  'Type a note or idea...',
  'Drop an image, PDF, or file...',
  'Save anything to your vault...',
];

const STATUS_MESSAGES = ['Detecting type...', 'AI analyzing...', 'Saving...'];

interface Props {
  onItemAdded: (item: Item) => void;
}

export default function UploadInput({ onItemAdded }: Props) {
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [placeholderIdx, setPlaceholderIdx] = useState(0);
  const [progressMsg, setProgressMsg] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  useEffect(() => {
    const interval = setInterval(() => {
      setPlaceholderIdx(i => (i + 1) % PLACEHOLDERS.length);
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  const upload = async (formData: FormData) => {
    setLoading(true);
    let progressIdx = 0;
    setProgressMsg(STATUS_MESSAGES[0]);
    const progressInterval = setInterval(() => {
      progressIdx = Math.min(progressIdx + 1, STATUS_MESSAGES.length - 1);
      setProgressMsg(STATUS_MESSAGES[progressIdx]);
    }, 1500);

    try {
      const { data } = await api.post('/api/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      onItemAdded(data.item);
      setText('');
      toast('success', `Saved to ${data.item.category} → ${data.item.subcategory}`);
    } catch (err: any) {
      const msg = err?.response?.data?.error || 'Failed to save';
      toast('error', msg);
    } finally {
      clearInterval(progressInterval);
      setLoading(false);
      setProgressMsg('');
    }
  };

  const handleTextSubmit = async () => {
    if (!text.trim() || loading) return;
    const fd = new FormData();
    fd.append('text', text.trim());
    await upload(fd);
  };

  const handleFile = async (file: File) => {
    const maxSize = 50 * 1024 * 1024;
    if (file.size > maxSize) {
      toast('error', 'File exceeds 50MB limit');
      return;
    }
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
            placeholder={PLACEHOLDERS[placeholderIdx]}
            rows={3}
            disabled={loading}
            className="w-full bg-transparent text-vault-text placeholder-vault-text-3 outline-none resize-y resize-vertical text-base min-h-[72px] max-h-[192px] disabled:opacity-50"
            onKeyDown={e => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') handleTextSubmit();
            }}
          />

          <div className="flex items-center gap-2 mt-2 text-lg text-vault-text-3">
            <span>🔗</span><span>📝</span><span>🖼</span><span>🎥</span><span>📄</span><span>🎵</span>
          </div>

          {loading && <UploadProgress status={progressMsg} />}

          <div className="flex items-center justify-between mt-3">
            <button
              onClick={() => fileRef.current?.click()}
              disabled={loading}
              className="flex items-center gap-1.5 text-vault-text-2 hover:text-vault-text text-sm transition-colors px-3 py-1.5 rounded-lg hover:bg-vault-surface-2 disabled:opacity-40"
            >
              <Upload size={14} />
              Upload file
            </button>

            <button
              onClick={handleTextSubmit}
              disabled={!text.trim() || loading}
              className="flex items-center gap-2 bg-vault-accent hover:bg-vault-accent-hover text-black font-semibold rounded-lg px-5 py-2 text-sm transition-all disabled:opacity-40 active:scale-[0.98]"
            >
              {loading ? <Loader2 size={14} className="animate-spin" /> : null}
              {loading ? 'Analyzing...' : 'Save to Vault'}
            </button>
          </div>
        </div>
      </div>

      <input
        ref={fileRef}
        type="file"
        className="hidden"
        accept="image/*,video/*,audio/*,.pdf,.txt,.md,.csv,.json,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.rtf,.odt,.ods,.odp,.zip,.7z,.rar"
        onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); }}
      />

      <p className="text-vault-text-3 text-xs mt-2 text-center">⌘ + Enter to save</p>
    </div>
  );
}
