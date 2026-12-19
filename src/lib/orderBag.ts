import type { Product } from '../types';
import { formatBRL, getEffectivePrice } from './catalogUtils';

export interface ProductPersonalization {
  customName: string;
  finish: 'Dourado' | 'Prata' | 'Lavanda' | 'Rosé';
  fabricTone: 'Lilás Lavanda' | 'Branco Pérola' | 'Rosa Quartzo' | 'Ametista Noite';
  note: string;
}

export interface OrderBagItem {
  key: string;
  productId: string;
  productName: string;
  productSlug: string;
  category: string;
  unitPrice: number;
  productionTime: string;
  imageUrl?: string;
  quantity: number;
  personalization?: ProductPersonalization;
}

export const PERSONALIZATION_FINISHES: {
  id: ProductPersonalization['finish'];
  swatch: string;
  textColor: string;
}[] = [
  { id: 'Dourado', swatch: '#D4AF37', textColor: '#F7E7B4' },
  { id: 'Prata', swatch: '#CBD5E1', textColor: '#F1F5F9' },
  { id: 'Lavanda', swatch: '#B492E3', textColor: '#EDE4FC' },
  { id: 'Rosé', swatch: '#E2A3A8', textColor: '#FBE6E8' },
];

export const PERSONALIZATION_TONES: {
  id: ProductPersonalization['fabricTone'];
  bg: string;
  border: string;
}[] = [
  { id: 'Lilás Lavanda', bg: '#7E54B3', border: '#C9B0EC' },
  { id: 'Branco Pérola', bg: '#F7F4FB', border: '#D7C8EA' },
  { id: 'Rosa Quartzo', bg: '#B97896', border: '#E8C5D6' },
  { id: 'Ametista Noite', bg: '#2A1D3D', border: '#8E61CC' },
];

export function hasPersonalizationDetails(p?: ProductPersonalization): boolean {
  if (!p) return false;
  return Boolean(p.customName.trim() || p.note.trim());
}

export function formatPersonalizationSummary(p?: ProductPersonalization): string {
  if (!p) return '';
  const parts: string[] = [];
  if (p.customName.trim()) {
    parts.push(`Nome/Monograma: "${p.customName.trim()}"`);
  }
  parts.push(`Acabamento: ${p.finish}`);
  parts.push(`Tom: ${p.fabricTone}`);
  if (p.note.trim()) {
    parts.push(`Obs.: ${p.note.trim()}`);
  }
  return parts.join(' · ');
}

export function createBagItemKey(productId: string, p?: ProductPersonalization): string {
  if (!p || !hasPersonalizationDetails(p)) {
    return `${productId}::padrao`;
  }
  return `${productId}::${p.customName.trim().toLowerCase()}|${p.finish}|${p.fabricTone}|${p.note.trim().toLowerCase()}`;
}

export function addProductToBag(
  items: OrderBagItem[],
  product: Product,
  quantity = 1,
  personalization?: ProductPersonalization
): OrderBagItem[] {
  const safeQty = Math.max(1, Math.min(99, Math.round(quantity)));
  const cleanPers =
    personalization && hasPersonalizationDetails(personalization)
      ? {
          ...personalization,
          customName: personalization.customName.trim().slice(0, 32),
          note: personalization.note.trim().slice(0, 140),
        }
      : undefined;

  const key = createBagItemKey(product.id, cleanPers);
  const existing = items.find((item) => item.key === key);

  if (existing) {
    return items.map((item) =>
      item.key === key
        ? { ...item, quantity: Math.min(99, item.quantity + safeQty) }
        : item
    );
  }

  return [
    ...items,
    {
      key,
      productId: product.id,
      productName: product.name,
      productSlug: product.slug || product.id,
      category: product.category,
      unitPrice: getEffectivePrice(product),
      productionTime: product.productionTime,
      imageUrl: product.images?.[0],
      quantity: safeQty,
      personalization: cleanPers,
    },
  ];
}

export function updateBagQuantity(
  items: OrderBagItem[],
  key: string,
  delta: number
): OrderBagItem[] {
  return items
    .map((item) =>
      item.key === key
        ? { ...item, quantity: Math.min(99, item.quantity + delta) }
        : item
    )
    .filter((item) => item.quantity > 0);
}

export function calculateBagSummary(items: OrderBagItem[]): {
  totalItems: number;
  subtotal: number;
  pixDiscount: number;
  pixTotal: number;
} {
  const totalItems = items.reduce((acc, item) => acc + item.quantity, 0);
  const subtotalCents = items.reduce(
    (acc, item) => acc + Math.round(item.unitPrice * 100) * item.quantity,
    0
  );
  const pixDiscountCents = Math.round(subtotalCents * 0.05);
  const pixTotalCents = subtotalCents - pixDiscountCents;
  return {
    totalItems,
    subtotal: subtotalCents / 100,
    pixDiscount: pixDiscountCents / 100,
    pixTotal: pixTotalCents / 100,
  };
}

export function buildMultiItemWhatsAppOrderLink(params: {
  whatsappNumber: string;
  brandName: string;
  items: OrderBagItem[];
  baseUrl: string;
}): { url: string; message: string } {
  const digits = params.whatsappNumber.replace(/\D/g, '') || '5511999999999';
  const summary = calculateBagSummary(params.items);
  const cleanBase = params.baseUrl.replace(/\/$/, '');

  const lines = params.items.map((item, idx) => {
    const lineTotal = formatBRL(item.unitPrice * item.quantity);
    const persText = item.personalization
      ? `\n   Personalização: ${formatPersonalizationSummary(item.personalization)}`
      : '';
    return `${idx + 1}. ${item.quantity}x ${item.productName} — ${lineTotal} (${item.productionTime})${persText}`;
  });

  const message = [
    `Olá, ${params.brandName}! Montei minha sacola de encomenda no Catálogo Digital:`,
    '',
    ...lines,
    '',
    `Subtotal (${summary.totalItems} ${summary.totalItems === 1 ? 'item' : 'itens'}): ${formatBRL(summary.subtotal)}`,
    `Valor estimado no Pix (5% OFF): ${formatBRL(summary.pixTotal)}`,
    cleanBase ? `Catálogo: ${cleanBase}` : '',
    '',
    'Poderia confirmar disponibilidade e próximos passos para personalização?',
  ]
    .filter((line) => line !== undefined)
    .join('\n')
    .replace(/\n{3,}/g, '\n\n');

  return {
    url: `https://wa.me/${digits}?text=${encodeURIComponent(message)}`,
    message,
  };
}
