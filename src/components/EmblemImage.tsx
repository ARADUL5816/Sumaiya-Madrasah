import React, { useState } from 'react';

interface EmblemImageProps {
  size?: number;
  className?: string;
  alt?: string;
}

const PRIMARY_EMBLEM_SRC = '/assets/madrasah-logo.png';
const FALLBACK_EMBLEM_SRC = '/assets/aistudio/20251212_111834_460862c0.png';

export const EmblemImage: React.FC<EmblemImageProps> = ({
  size = 40,
  className = '',
  alt = 'হযরত সুমাইয়া (রা.) নূরানী মাদরাসা লোগো',
}) => {
  const [srcIndex, setSrcIndex] = useState(0);

  if (srcIndex >= 2) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`flex shrink-0 items-center justify-center rounded-xl bg-[#0F5C5C] ${className}`}
        aria-label={alt}
      >
        <svg viewBox="0 0 64 64" className="h-3/4 w-3/4" fill="none">
          <g transform="translate(32 32)">
            <rect x="-16" y="-16" width="32" height="32" rx="2" stroke="#F0DFB8" strokeWidth="2.5" />
            <rect x="-16" y="-16" width="32" height="32" rx="2" transform="rotate(45)" stroke="#F0DFB8" strokeWidth="2.5" />
            <path d="M-8 4 C-5 2 -2 2.5 0 5 C2 2.5 5 2 8 4 L8 -2 C5 -4 2 -3.5 0 -1 C-2 -3.5 -5 -4 -8 -2 Z" fill="#E6F4F1" />
          </g>
        </svg>
      </div>
    );
  }

  return (
    <img
      src={srcIndex === 0 ? PRIMARY_EMBLEM_SRC : FALLBACK_EMBLEM_SRC}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setSrcIndex((prev) => prev + 1)}
      style={{ width: size, height: size }}
      className={`shrink-0 rounded-xl bg-white object-contain ${className}`}
    />
  );
};
