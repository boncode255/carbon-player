import { useState } from 'react';
import { Disc3, Film } from 'lucide-react';
import type { MediaType } from '../types/media';

interface ArtworkCoverProps {
  src: string | null | undefined;
  alt: string;
  type?: MediaType;
  className?: string;
  rounded?: string;
}

export function ArtworkCover({
  src,
  alt,
  type = 'audio',
  className = 'w-12 h-12',
  rounded = 'rounded-lg',
}: ArtworkCoverProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`${className} ${rounded} bg-[#1C1C1C] border border-[#303030] flex items-center justify-center shrink-0 overflow-hidden`}
        aria-label={alt}
      >
        {type === 'video' ? (
          <Film className="w-1/3 h-1/3 text-[#777777]" />
        ) : (
          <Disc3 className="w-2/5 h-2/5 text-[#1677FF]/75" />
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
      className={`${className} ${rounded} object-cover bg-[#1C1C1C] border border-[#303030] shrink-0`}
    />
  );
}
