import React from 'react';
import { Moon, Sun } from 'lucide-react';
import type { ThemeMode } from '../lib/theme';

interface ThemeToggleButtonProps {
  theme: ThemeMode;
  onToggle: () => void;
  showLabel?: boolean;
  className?: string;
}

export const ThemeToggleButton: React.FC<ThemeToggleButtonProps> = ({
  theme,
  onToggle,
  showLabel = false,
  className = '',
}) => {
  const isDark = theme === 'dark';
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={isDark ? 'Mudar para modo claro' : 'Mudar para modo escuro'}
      title={isDark ? 'Modo Claro (Lavanda Suave)' : 'Modo Escuro (Noite Lavanda)'}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-line-strong bg-surface text-ink-secondary hover:bg-surface-alt hover:text-brand-ink transition-colors whitespace-nowrap shrink-0 ${
        showLabel ? 'px-3 py-1.5 text-xs font-medium' : 'w-9 h-9'
      } ${className}`}
    >
      {isDark ? (
        <Sun className="w-4 h-4 text-[#DFC4FF]" />
      ) : (
        <Moon className="w-4 h-4 text-[#6D3B9E]" />
      )}
      {showLabel && <span>{isDark ? 'Modo Claro' : 'Modo Escuro'}</span>}
    </button>
  );
};
