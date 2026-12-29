import React, { useState } from 'react';

export type MadrasahHeaderVariant = 'a4' | 'app' | 'receipt';

interface MadrasahHeaderBannerProps {
  variant?: MadrasahHeaderVariant;
  alt?: string;
  className?: string;
}

const PRIMARY_HEADER_SRC = '/assets/madrasah-header.png';
const FALLBACK_HEADER_SRC = '/assets/aistudio/madrasa_header_ece7e29b.png';

const VARIANT_CLASS: Record<MadrasahHeaderVariant, string> = {
  a4: 'madrasah-header-a4',
  app: 'madrasah-header-app',
  receipt: 'madrasah-header-receipt',
};

export const MadrasahHeaderBanner: React.FC<MadrasahHeaderBannerProps> = ({
  variant = 'a4',
  alt = 'হযরত সুমাইয়া (রা.) নূরানী মাদরাসা',
  className = '',
}) => {
  const [srcIndex, setSrcIndex] = useState(0);

  if (srcIndex >= 2) {
    return (
      <div className={`text-center font-bold text-[#0F5C5C] ${className}`}>
        {alt}
      </div>
    );
  }

  return (
    <img
      src={srcIndex === 0 ? PRIMARY_HEADER_SRC : FALLBACK_HEADER_SRC}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setSrcIndex((prev) => prev + 1)}
      className={`${VARIANT_CLASS[variant]} ${className}`}
    />
  );
};
