import React, { useState } from 'react';

export const DEFAULT_LOGO_SRC = '/src/assets/images/fire_x_arena_logo_1796990476503.jpg';

interface BrandLogoProps {
  src?: string;
  alt?: string;
  size?: number;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  src = DEFAULT_LOGO_SRC,
  alt = 'FIRE X ARENA Logo',
  size = 36,
  className = '',
}) => {
  const [imgError, setImgError] = useState(false);

  if (imgError || !src) {
    return (
      <div
        className={`flex items-center justify-center rounded-lg border border-amber-500/40 bg-slate-900 shrink-0 ${className}`}
        style={{ width: size, height: size }}
        aria-label={alt}
      >
        <svg viewBox="0 0 40 40" className="w-3/4 h-3/4" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path
            d="M8 8L20 20M32 8L20 20M20 20L8 32M20 20L32 32"
            stroke="#F59E0B"
            strokeWidth="4.2"
            strokeLinecap="round"
          />
          <path
            d="M20 4L24 12L20 16L16 12L20 4Z"
            fill="#EA580C"
          />
        </svg>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setImgError(true)}
      className={`rounded-lg object-cover border border-amber-500/30 shrink-0 ${className}`}
      style={{ width: size, height: size }}
    />
  );
};
