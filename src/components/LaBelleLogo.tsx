import React from 'react';
import { clampLogoScale } from '../lib/brandTheme';

interface LaBelleLogoProps {
  logoUrl?: string;
  brandName?: string;
  logoScale?: number;
  compact?: boolean;
  className?: string;
}

export const LaBelleLogo: React.FC<LaBelleLogoProps> = ({
  logoUrl,
  brandName = 'LA’BELLE',
  logoScale = 1,
  compact = false,
  className = '',
}) => {
  const safeScale = clampLogoScale(logoScale);

  if (logoUrl && logoUrl.trim().length > 0) {
    const baseHeight = compact ? 36 : 48;
    const scaledHeight = Math.round(baseHeight * safeScale);
    const scaledMaxWidth = Math.round((compact ? 156 : 220) * safeScale);

    return (
      <div className={`inline-flex items-center gap-3 shrink-0 ${className}`}>
        <img
          src={logoUrl}
          alt={brandName}
          referrerPolicy="no-referrer"
          style={{ height: `${scaledHeight}px`, maxWidth: `${scaledMaxWidth}px` }}
          className="w-auto object-contain transition-transform duration-200 dark:rounded-md dark:bg-white/95 dark:px-1.5 dark:py-0.5"
        />
      </div>
    );
  }

  const iconSize = Math.round((compact ? 34 : 42) * safeScale);

  return (
    <div className={`inline-flex items-center gap-2.5 shrink-0 ${className}`}>
      <svg
        viewBox="0 0 44 44"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ width: `${iconSize}px`, height: `${iconSize}px` }}
        className="shrink-0"
        aria-hidden="true"
      >
        <rect
          x="1"
          y="1"
          width="42"
          height="42"
          rx="12"
          className="fill-surface-soft stroke-champagne/80 dark:fill-[#261C38] dark:stroke-champagne/60"
          strokeWidth="1.2"
        />
        <path
          d="M15 31V13.5M15 31H24.5C26.5 31 28.5 29.8 29 27.5"
          className="stroke-brand-ink dark:stroke-[#DFCBF2]"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M23.5 14C26.5 14 29 15.6 29 18.2C29 20.1 27.7 21.3 25.8 21.8C28.2 22.3 30 23.9 30 26.3C30 29.1 27.6 31 24.2 31"
          className="stroke-brand dark:stroke-[#C5A4E8]"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
        <path
          d="M20.5 11.5C21.8 9.2 24.8 9.2 26 11.5C24.2 12.6 22.2 12.6 20.5 11.5Z"
          className="fill-champagne"
        />
      </svg>
      <span
        className={`font-editorial font-semibold tracking-tight text-ink whitespace-nowrap ${
          compact ? 'text-xl' : 'text-2xl'
        }`}
      >
        LA’BELLE
      </span>
    </div>
  );
};
