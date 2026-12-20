import { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';

interface SmartImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function SmartImage({ src, alt, className = '', fallbackLabel }: SmartImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center gap-1 bg-gradient-to-br from-[#23104c] via-[#170a35] to-[#0f0524] text-ink-muted ${className}`}
      >
        <ImageOff className="h-5 w-5 opacity-60" />
        {fallbackLabel && (
          <span className="max-w-[90%] truncate px-2 text-center text-[11px] font-medium opacity-75">
            {fallbackLabel}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
