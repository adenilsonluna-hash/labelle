import React from 'react';
import { MessageCircle, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import type { StoreSettings } from '../types';
import { formatBRL } from '../lib/catalogUtils';
import {
  buildMultiItemWhatsAppOrderLink,
  calculateBagSummary,
  formatPersonalizationSummary,
  type OrderBagItem,
} from '../lib/orderBag';
import { SafeImage } from './SafeImage';

interface OrderBagDrawerProps {
  open: boolean;
  items: OrderBagItem[];
  settings: StoreSettings;
  baseUrl: string;
  onClose: () => void;
  onUpdateQuantity: (key: string, delta: number) => void;
  onClearBag: () => void;
}

export const OrderBagDrawer: React.FC<OrderBagDrawerProps> = ({
  open,
  items,
  settings,
  baseUrl,
  onClose,
  onUpdateQuantity,
  onClearBag,
}) => {
  if (!open) return null;

  const summary = calculateBagSummary(items);
  const waOrder = buildMultiItemWhatsAppOrderLink({
    whatsappNumber: settings.whatsappNumber,
    brandName: settings.brandName,
    items,
    baseUrl,
  });

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Sacola de encomenda LA’BELLE"
    >
      <div
        className="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
        onClick={onClose}
      />

      <aside className="relative z-10 w-full max-w-md bg-surface text-ink border-l border-line h-full flex flex-col">
        <div className="px-6 py-4 border-b border-line flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-brand-kicker" />
            <div>
              <h2 className="font-editorial text-2xl font-semibold text-ink leading-none">
                Sacola de Encomenda
              </h2>
              <p className="text-xs text-ink-muted mt-0.5">
                {summary.totalItems}{' '}
                {summary.totalItems === 1 ? 'item selecionado' : 'itens selecionados'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar sacola de encomenda"
            className="p-2 rounded-lg border border-line text-ink-secondary hover:bg-surface-alt"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {items.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <ShoppingBag className="w-10 h-10 text-ink-muted mx-auto opacity-50" />
              <p className="font-editorial text-2xl font-semibold text-ink">
                Sua sacola está vazia
              </p>
              <p className="text-xs text-ink-secondary max-w-xs mx-auto leading-relaxed">
                Adicione agendas, canecas, cadernos ou kits personalizados para montar uma encomenda única pelo WhatsApp.
              </p>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.key}
                className="flex gap-3.5 p-3.5 rounded-xl bg-surface-alt border border-line"
              >
                <div className="w-16 h-16 rounded-lg overflow-hidden border border-line shrink-0 bg-surface-soft">
                  <SafeImage
                    src={item.imageUrl}
                    alt={item.productName}
                    fallbackTitle={item.productName}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-ink leading-snug line-clamp-2">
                      {item.productName}
                    </p>
                    <button
                      type="button"
                      onClick={() => onUpdateQuantity(item.key, -item.quantity)}
                      aria-label={`Remover ${item.productName} da sacola`}
                      className="p-1 text-ink-muted hover:text-[#DC2626] shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {item.personalization && (
                    <p className="text-[11px] text-brand-ink bg-surface-soft rounded-md px-2 py-1 leading-snug">
                      {formatPersonalizationSummary(item.personalization)}
                    </p>
                  )}

                  <div className="flex items-center justify-between pt-1">
                    <div className="inline-flex items-center border border-line-strong rounded-lg bg-surface">
                      <button
                        type="button"
                        onClick={() => onUpdateQuantity(item.key, -1)}
                        aria-label={`Diminuir quantidade de ${item.productName}`}
                        className="p-1.5 text-ink-secondary hover:text-ink"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="px-2.5 text-xs font-mono tabular-nums font-semibold text-ink">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQuantity(item.key, 1)}
                        aria-label={`Aumentar quantidade de ${item.productName}`}
                        className="p-1.5 text-ink-secondary hover:text-ink"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <span className="font-mono tabular-nums text-sm font-semibold text-brand-ink">
                      {formatBRL(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {items.length > 0 && (
          <div className="p-6 border-t border-line bg-surface-alt space-y-4">
            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between text-ink-secondary">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums font-medium text-ink">
                  {formatBRL(summary.subtotal)}
                </span>
              </div>
              <div className="flex items-center justify-between text-[#15803D] dark:text-[#6EE7B7]">
                <span>Desconto estimado no Pix (5%)</span>
                <span className="font-mono tabular-nums font-medium">
                  - {formatBRL(summary.pixDiscount)}
                </span>
              </div>
              <div className="flex items-baseline justify-between pt-2 border-t border-line">
                <span className="text-sm font-semibold text-ink">Total no Pix</span>
                <span className="font-mono tabular-nums text-xl font-semibold text-brand-ink">
                  {formatBRL(summary.pixTotal)}
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <a
                href={waOrder.url}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-brand text-white text-xs sm:text-sm font-semibold hover:bg-brand-hover transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4" />
                FINALIZAR ENCOMENDA PELO WHATSAPP
              </a>
              <button
                type="button"
                onClick={onClearBag}
                className="w-full py-2 text-xs text-ink-muted hover:text-ink transition-colors"
              >
                Limpar sacola
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
};
