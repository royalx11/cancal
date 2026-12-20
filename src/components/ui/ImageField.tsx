import React, { useRef, useState } from 'react';
import { Loader2, Upload } from 'lucide-react';
import { uploadImageToImgBB } from '../../lib/firebase';
import { useToast } from '../../context/ToastContext';
import { SmartImage } from './SmartImage';

interface ImageFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (url: string) => void;
  placeholder?: string;
  required?: boolean;
  previewAspect?: 'video' | 'square';
}

export function ImageField({
  id,
  label,
  value,
  onChange,
  placeholder = 'https://...',
  required = false,
  previewAspect = 'video',
}: ImageFieldProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const { showToast } = useToast();

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploading(true);
    try {
      const url = await uploadImageToImgBB(file);
      onChange(url);
      showToast('Image uploaded', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Image upload failed';
      showToast(msg, 'error');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-xs font-medium text-ink-muted">
        {label}
        {required && <span className="ml-0.5 text-gold">*</span>}
      </label>
      <div className="flex items-stretch gap-2">
        <input
          id={id}
          type="url"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          required={required}
          className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-plum-border bg-obsidian px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted/45 transition-colors focus:border-royal focus:outline-none"
        />
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
          tabIndex={-1}
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          className="flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-plum-border bg-plum-light px-3.5 py-2 text-xs font-semibold text-gold transition-colors hover:border-gold/50 hover:bg-[#23104c] disabled:opacity-60"
        >
          {uploading ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Uploading</span>
            </>
          ) : (
            <>
              <Upload className="h-3.5 w-3.5" />
              <span>Upload</span>
            </>
          )}
        </button>
      </div>
      {value && (
        <div
          className={`mt-1 overflow-hidden rounded-xl border border-plum-border bg-obsidian ${
            previewAspect === 'square' ? 'h-16 w-16' : 'h-24 w-44'
          }`}
        >
          <SmartImage
            src={value}
            alt={label}
            className="h-full w-full object-cover"
          />
        </div>
      )}
    </div>
  );
}
