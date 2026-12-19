import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Download,
  Globe,
  Moon,
  Package,
  Palette,
  Search,
  Sun,
  X,
} from 'lucide-react';
import type { AdminSection, Product } from '../types';
import type { ThemeMode } from '../lib/theme';
import { formatBRL, getEffectivePrice } from '../lib/catalogUtils';

interface CommandItem {
  id: string;
  group: 'Ações Rápidas' | 'Módulos' | 'Produtos';
  label: string;
  subtitle?: string;
  icon: React.ReactNode;
  onSelect: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  theme: ThemeMode;
  products: Product[];
  menuItems: { id: AdminSection; label: string; icon: React.ReactNode }[];
  onClose: () => void;
  onNavigate: (section: AdminSection) => void;
  onOpenProductInStudio: (product: Product) => void;
  onToggleTheme: () => void;
  onOpenPublicCatalog: () => void;
  onExportBackup: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  theme,
  products,
  menuItems,
  onClose,
  onNavigate,
  onOpenProductInStudio,
  onToggleTheme,
  onOpenPublicCatalog,
  onExportBackup,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const actions: CommandItem[] = [
      {
        id: 'act-theme',
        group: 'Ações Rápidas',
        label: theme === 'dark' ? 'Alternar para Modo Claro (Lavanda Suave)' : 'Alternar para Modo Escuro (Noite Lavanda)',
        subtitle: 'Atualiza o visual de toda a plataforma',
        icon: theme === 'dark' ? <Sun className="w-4 h-4 text-brand-kicker" /> : <Moon className="w-4 h-4 text-brand-kicker" />,
        onSelect: () => {
          onToggleTheme();
          onClose();
        },
      },
      {
        id: 'act-studio',
        group: 'Ações Rápidas',
        label: 'Criar Campanha Completa com IA (Estúdio Criativo)',
        subtitle: 'Gera 4 formatos + legendas + link direto',
        icon: <Palette className="w-4 h-4 text-brand-kicker" />,
        onSelect: () => {
          onNavigate('estudio');
          onClose();
        },
      },
      {
        id: 'act-public',
        group: 'Ações Rápidas',
        label: 'Abrir Vitrine Pública do Catálogo Digital',
        subtitle: 'Visualizar como cliente',
        icon: <Globe className="w-4 h-4 text-brand-kicker" />,
        onSelect: () => {
          onOpenPublicCatalog();
          onClose();
        },
      },
      {
        id: 'act-backup',
        group: 'Ações Rápidas',
        label: 'Exportar Backup Completo em JSON',
        subtitle: 'Produtos, pedidos, clientes e artes',
        icon: <Download className="w-4 h-4 text-brand-kicker" />,
        onSelect: () => {
          onExportBackup();
          onClose();
        },
      },
    ];

    const navCommands: CommandItem[] = menuItems.map((m) => ({
      id: `nav-${m.id}`,
      group: 'Módulos',
      label: m.label,
      subtitle: 'Ir para módulo administrativo',
      icon: m.icon,
      onSelect: () => {
        onNavigate(m.id);
        onClose();
      },
    }));

    const productCommands: CommandItem[] = products.slice(0, 12).map((p) => ({
      id: `prod-${p.id}`,
      group: 'Produtos',
      label: p.name,
      subtitle: `${p.category} · ${formatBRL(getEffectivePrice(p))} · Abrir no Estúdio Criativo`,
      icon: <Package className="w-4 h-4 text-brand-kicker" />,
      onSelect: () => {
        onOpenProductInStudio(p);
        onClose();
      },
    }));

    const all = [...actions, ...navCommands, ...productCommands];
    const q = query.trim().toLowerCase();
    if (!q) return all;
    return all.filter((item) =>
      `${item.label} ${item.subtitle || ''} ${item.group}`.toLowerCase().includes(q)
    );
  }, [
    theme,
    menuItems,
    products,
    query,
    onClose,
    onNavigate,
    onOpenProductInStudio,
    onToggleTheme,
    onOpenPublicCatalog,
    onExportBackup,
  ]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (items.length ? (prev - 1 + items.length) % items.length : 0));
    } else if (e.key === 'Enter' && items[activeIndex]) {
      e.preventDefault();
      items[activeIndex].onSelect();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Busca rápida de comandos LA’BELLE"
    >
      <div className="fixed inset-0 bg-black/50 backdrop-blur-[2px]" onClick={onClose} />

      <div
        onKeyDown={handleKeyDown}
        className="relative z-10 w-full max-w-xl bg-surface text-ink border border-line-strong rounded-2xl overflow-hidden shadow-2xl"
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-line">
          <Search className="w-4 h-4 text-ink-muted shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar módulos, produtos ou ações (ex.: modo escuro, agenda, backup)..."
            aria-label="Buscar módulos, produtos ou ações"
            className="flex-1 bg-transparent border-none text-sm text-ink placeholder:text-ink-muted focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar busca rápida"
            className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-alt"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[380px] overflow-y-auto p-2 space-y-1">
          {items.length === 0 ? (
            <p className="py-10 text-center text-xs text-ink-muted">
              Nenhum resultado para &ldquo;{query}&rdquo;.
            </p>
          ) : (
            items.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={item.onSelect}
                className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-left transition-colors ${
                  idx === activeIndex
                    ? 'bg-surface-soft text-brand-ink'
                    : 'text-ink hover:bg-surface-alt'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="shrink-0">{item.icon}</span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">{item.label}</p>
                    {item.subtitle && (
                      <p className="text-[11px] text-ink-muted truncate">{item.subtitle}</p>
                    )}
                  </div>
                </div>
                <span className="text-[11px] text-ink-muted inline-flex items-center gap-1 shrink-0">
                  {item.group}
                  <ArrowRight className="w-3 h-3" />
                </span>
              </button>
            ))
          )}
        </div>

        <div className="px-4 py-2.5 border-t border-line bg-surface-alt flex items-center justify-between text-[11px] text-ink-muted">
          <span>Use as setas para navegar e Enter para abrir</span>
          <span className="font-mono">ESC para fechar</span>
        </div>
      </div>
    </div>
  );
};
