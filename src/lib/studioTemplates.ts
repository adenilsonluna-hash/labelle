import type { CanvasState, Product, StoreSettings } from '../types';
import { buildProductDirectUrl, formatBRL, getEffectivePrice, isOnPromotion } from './catalogUtils';

export interface StudioFormat {
  id: string;
  label: string;
  platform: string;
  width: number;
  height: number;
}

export const STUDIO_FORMATS: StudioFormat[] = [
  { id: 'ig-square', label: '1080 × 1080 · Post Quadrado', platform: 'Instagram', width: 1080, height: 1080 },
  { id: 'ig-vertical', label: '1080 × 1350 · Post Vertical', platform: 'Instagram', width: 1080, height: 1350 },
  { id: 'story-status', label: '1080 × 1920 · Story & Status', platform: 'Story / WhatsApp', width: 1080, height: 1920 },
  { id: 'fb-post', label: '1200 × 630 · Post Facebook', platform: 'Facebook', width: 1200, height: 630 },
  { id: 'custom', label: 'Personalizado', platform: 'Personalizado', width: 1080, height: 1080 },
];

export const STUDIO_STYLES = [
  'Elegante',
  'Delicado',
  'Minimalista',
  'Infantil',
  'Promocional',
  'Luxuoso',
  'Moderno',
  'Criativo',
  'Comemorativo',
] as const;

export const STUDIO_MATERIAL_TYPES = [
  'Post para Instagram',
  'Story',
  'Status WhatsApp',
  'Banner promocional',
  'Post para Facebook',
  'Capa',
  'Anúncio',
  'Lançamento',
  'Campanha comemorativa',
  'Catálogo de coleção',
  'Arte personalizada',
] as const;

const STYLE_PALETTES: Record<string, { bg: string; grad: string; accent: string; ink: string }> = {
  Elegante: { bg: '#FAF7FD', grad: '#EDE3FA', accent: '#6D3B9E', ink: '#261F30' },
  Delicado: { bg: '#FFFDFD', grad: '#F3ECFA', accent: '#8E61CC', ink: '#332645' },
  Minimalista: { bg: '#FFFFFF', grad: '#F6F4FA', accent: '#4A2B6F', ink: '#1E1826' },
  Infantil: { bg: '#FDF9FF', grad: '#EADDFB', accent: '#9B5DE5', ink: '#2E1E46' },
  Promocional: { bg: '#F7F1FC', grad: '#DFC9F7', accent: '#6D3B9E', ink: '#221533' },
  Luxuoso: { bg: '#2A1D3D', grad: '#422963', accent: '#D8B4F8', ink: '#FFFFFF' },
  Moderno: { bg: '#F8F7FC', grad: '#E8E0F6', accent: '#5D2E96', ink: '#1D1726' },
  Criativo: { bg: '#FBF7FF', grad: '#E4D4F8', accent: '#7B3FC4', ink: '#26193B' },
  Comemorativo: { bg: '#FAF5FD', grad: '#E9DCF8', accent: '#6D3B9E', ink: '#291D38' },
};

export function createCanvasTemplate(params: {
  format: StudioFormat;
  style: string;
  product?: Product | null;
  headline?: string;
  subheadline?: string;
  ctaText?: string;
  settings: StoreSettings;
  customImageUrl?: string;
}): CanvasState {
  const { format, style, product, settings } = params;
  const palette = STYLE_PALETTES[style] ?? STYLE_PALETTES.Elegante;
  const w = Math.max(400, Math.min(2400, format.width));
  const h = Math.max(400, Math.min(2400, format.height));
  const isWide = w > h * 1.25;
  const isTall = h > w * 1.3;

  const productTitle = params.headline?.trim() || product?.name || 'Personalizados Exclusivos';
  const effectivePrice = product ? getEffectivePrice(product) : null;
  const promoFlag = product ? isOnPromotion(product) : false;
  const priceLabel =
    effectivePrice !== null
      ? promoFlag
        ? `OFERTA ${formatBRL(effectivePrice)}`
        : formatBRL(effectivePrice)
      : 'Sob encomenda';
  const subtitle =
    params.subheadline?.trim() ||
    (product ? `${product.category} · Prazo: ${product.productionTime}` : settings.slogan);
  const cta = params.ctaText?.trim() || 'Encomende pelo WhatsApp LA’BELLE';
  const photo = params.customImageUrl || product?.images?.[0] || settings.coverImageUrl;

  if (isWide) {
    return {
      width: w,
      height: h,
      formatId: format.id,
      backgroundColor: palette.bg,
      backgroundGradientTo: palette.grad,
      accentColor: palette.accent,
      style,
      elements: [
        {
          id: 'el-logo',
          type: 'logo',
          x: Math.round(w * 0.05),
          y: Math.round(h * 0.08),
          width: Math.round(w * 0.36),
          height: 54,
          text: settings.brandName,
          color: palette.accent,
          fontSize: 28,
          fontFamily: 'serif',
          fontWeight: 'bold',
          align: 'left',
          imageUrl: settings.logoUrl || undefined,
        },
        {
          id: 'el-photo',
          type: 'image',
          x: Math.round(w * 0.54),
          y: Math.round(h * 0.08),
          width: Math.round(w * 0.41),
          height: Math.round(h * 0.84),
          imageUrl: photo,
          opacity: 1,
        },
        {
          id: 'el-title',
          type: 'text',
          x: Math.round(w * 0.05),
          y: Math.round(h * 0.28),
          width: Math.round(w * 0.45),
          height: Math.round(h * 0.26),
          text: productTitle,
          fontSize: 48,
          fontFamily: 'serif',
          fontWeight: 'bold',
          color: palette.ink,
          align: 'left',
        },
        {
          id: 'el-sub',
          type: 'text',
          x: Math.round(w * 0.05),
          y: Math.round(h * 0.56),
          width: Math.round(w * 0.45),
          height: 56,
          text: subtitle,
          fontSize: 22,
          fontFamily: 'sans',
          fontWeight: 'normal',
          color: palette.ink,
          align: 'left',
          opacity: 0.85,
        },
        {
          id: 'el-price',
          type: 'badge',
          x: Math.round(w * 0.05),
          y: Math.round(h * 0.70),
          width: Math.round(w * 0.28),
          height: 62,
          text: priceLabel,
          fontSize: 28,
          fontFamily: 'mono',
          fontWeight: 'bold',
          color: '#FFFFFF',
          bgColor: palette.accent,
          align: 'center',
        },
        {
          id: 'el-cta',
          type: 'text',
          x: Math.round(w * 0.05),
          y: Math.round(h * 0.86),
          width: Math.round(w * 0.45),
          height: 40,
          text: cta,
          fontSize: 20,
          fontFamily: 'sans',
          fontWeight: 'bold',
          color: palette.accent,
          align: 'left',
        },
      ],
    };
  }

  return {
    width: w,
    height: h,
    formatId: format.id,
    backgroundColor: palette.bg,
    backgroundGradientTo: palette.grad,
    accentColor: palette.accent,
    style,
    elements: [
      {
        id: 'el-logo',
        type: 'logo',
        x: Math.round(w * 0.1),
        y: Math.round(h * (isTall ? 0.06 : 0.05)),
        width: Math.round(w * 0.8),
        height: 60,
        text: settings.brandName,
        color: palette.accent,
        fontSize: isTall ? 38 : 34,
        fontFamily: 'serif',
        fontWeight: 'bold',
        align: 'center',
        imageUrl: settings.logoUrl || undefined,
      },
      {
        id: 'el-photo',
        type: 'image',
        x: Math.round(w * 0.1),
        y: Math.round(h * (isTall ? 0.14 : 0.14)),
        width: Math.round(w * 0.8),
        height: Math.round(h * (isTall ? 0.46 : 0.48)),
        imageUrl: photo,
        opacity: 1,
      },
      {
        id: 'el-title',
        type: 'text',
        x: Math.round(w * 0.08),
        y: Math.round(h * (isTall ? 0.64 : 0.65)),
        width: Math.round(w * 0.84),
        height: Math.round(h * 0.1),
        text: productTitle,
        fontSize: isTall ? 60 : 52,
        fontFamily: 'serif',
        fontWeight: 'bold',
        color: palette.ink,
        align: 'center',
      },
      {
        id: 'el-sub',
        type: 'text',
        x: Math.round(w * 0.1),
        y: Math.round(h * (isTall ? 0.74 : 0.75)),
        width: Math.round(w * 0.8),
        height: 60,
        text: subtitle,
        fontSize: isTall ? 28 : 24,
        fontFamily: 'sans',
        fontWeight: 'normal',
        color: palette.ink,
        align: 'center',
        opacity: 0.85,
      },
      {
        id: 'el-price',
        type: 'badge',
        x: Math.round(w * 0.25),
        y: Math.round(h * (isTall ? 0.81 : 0.82)),
        width: Math.round(w * 0.5),
        height: isTall ? 84 : 70,
        text: priceLabel,
        fontSize: isTall ? 38 : 32,
        fontFamily: 'mono',
        fontWeight: 'bold',
        color: '#FFFFFF',
        bgColor: palette.accent,
        align: 'center',
      },
      {
        id: 'el-cta',
        type: 'text',
        x: Math.round(w * 0.1),
        y: Math.round(h * (isTall ? 0.90 : 0.92)),
        width: Math.round(w * 0.8),
        height: 46,
        text: cta,
        fontSize: isTall ? 26 : 22,
        fontFamily: 'sans',
        fontWeight: 'bold',
        color: palette.accent,
        align: 'center',
      },
    ],
  };
}

export interface HistoryStack<T> {
  past: T[];
  present: T;
  future: T[];
}

export function createHistory<T>(initial: T): HistoryStack<T> {
  return { past: [], present: initial, future: [] };
}

export function pushHistory<T>(stack: HistoryStack<T>, next: T, maxSize = 30): HistoryStack<T> {
  const past = [...stack.past, stack.present].slice(-maxSize);
  return { past, present: next, future: [] };
}

export function undoHistory<T>(stack: HistoryStack<T>): HistoryStack<T> {
  if (stack.past.length === 0) return stack;
  const previous = stack.past[stack.past.length - 1];
  return {
    past: stack.past.slice(0, -1),
    present: previous,
    future: [stack.present, ...stack.future],
  };
}

export function redoHistory<T>(stack: HistoryStack<T>): HistoryStack<T> {
  if (stack.future.length === 0) return stack;
  const next = stack.future[0];
  return {
    past: [...stack.past, stack.present],
    present: next,
    future: stack.future.slice(1),
  };
}

export function buildOneClickFallbackCopy(product: Product, settings: StoreSettings, baseUrl: string) {
  const price = formatBRL(getEffectivePrice(product));
  const link = buildProductDirectUrl(baseUrl, product);
  const commercialCaption = [
    `${product.name} — feito especialmente para refletir a sua identidade.`,
    ``,
    product.description,
    ``,
    `Valor: ${price} · Prazo de produção: ${product.productionTime}.`,
    `Encomende pelo link do nosso Catálogo Digital ou chame no WhatsApp:`,
    link,
    ``,
    `#LaBellePersonalizados #PapelariaPersonalizada #${product.category.replace(/\s+/g, '')}`,
  ].join('\n');

  const broadcastMessage = [
    `Oi! Olha essa novidade linda da ${settings.brandName}:`,
    `${product.name} por ${price} (prazo: ${product.productionTime}).`,
    `Veja mais fotos e peça o seu personalizado aqui: ${link}`,
  ].join('\n');

  return { link, commercialCaption, broadcastMessage };
}
