import { useState } from 'react';
import { NOTEBASE_CONFIG } from '../config/notebaseConfig';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BrandLogoProps['size']>, string> = {
  sm: 'w-7 h-7 rounded-lg',
  md: 'w-9 h-9 rounded-xl',
  lg: 'w-11 h-11 rounded-xl',
  xl: 'w-24 h-24 sm:w-28 sm:h-28 rounded-[26px]',
};

const SIZE_PX: Record<NonNullable<BrandLogoProps['size']>, number> = {
  sm: 28,
  md: 36,
  lg: 44,
  xl: 112,
};

export function BrandLogo({ size = 'md', className = '' }: BrandLogoProps) {
  const [failed, setFailed] = useState(false);
  const px = SIZE_PX[size];

  if (failed) {
    return (
      <div
        className={`flex items-center justify-center bg-gradient-to-br from-[#0F172A] to-[#4F46E5] text-white font-display font-extrabold select-none shadow-sm ${SIZE_CLASSES[size]} ${className}`}
        aria-label={NOTEBASE_CONFIG.appName}
      >
        N
      </div>
    );
  }

  return (
    <div
      className={`nb-preserve-light overflow-hidden bg-white ring-1 ring-slate-200/80 shadow-sm shrink-0 flex items-center justify-center ${SIZE_CLASSES[size]} ${className}`}
    >
      <img
        src="/notebase-icon-sm.webp"
        alt="NoteBase Logo"
        width={px}
        height={px}
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-contain p-0.5"
      />
    </div>
  );
}
