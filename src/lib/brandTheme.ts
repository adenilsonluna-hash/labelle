import type { ThemeMode } from './theme';

export interface BrandPaletteConfig {
  primaryColor: string;
  secondaryColor: string;
  champagneColor: string;
  logoScale: number;
}

export const OFFICIAL_LABELLE_PALETTE: BrandPaletteConfig = {
  primaryColor: '#9874B8',
  secondaryColor: '#E9DDF2',
  champagneColor: '#D8C2A0',
  logoScale: 1,
};

export interface BrandPreset {
  id: string;
  name: string;
  description: string;
  primaryColor: string;
  secondaryColor: string;
  champagneColor: string;
}

export const BRAND_PALETTE_PRESETS: BrandPreset[] = [
  {
    id: 'labelle-oficial',
    name: 'LA’BELLE Boutique Oficial',
    description: 'Lilás assinatura #9874B8, lavanda suave e detalhes champagne.',
    primaryColor: '#9874B8',
    secondaryColor: '#E9DDF2',
    champagneColor: '#D8C2A0',
  },
  {
    id: 'lavanda-imperial',
    name: 'Lavanda Real',
    description: 'Contraste mais profundo em roxo aveludado com champagne clássico.',
    primaryColor: '#7B54A3',
    secondaryColor: '#EDE3F7',
    champagneColor: '#D8C2A0',
  },
  {
    id: 'orquidea-suave',
    name: 'Orquídea & Rosé',
    description: 'Lilás rosado delicado ideal para presentes maternos e afetivos.',
    primaryColor: '#A36DA8',
    secondaryColor: '#F2E5F3',
    champagneColor: '#DEC4A8',
  },
];

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function sanitizeHexColor(value: string | undefined, fallback: string): string {
  if (!value) return fallback;
  const trimmed = value.trim();
  return HEX_COLOR_RE.test(trimmed) ? trimmed.toUpperCase() : fallback;
}

export function clampLogoScale(scale: number | undefined): number {
  if (typeof scale !== 'number' || !Number.isFinite(scale)) return 1;
  return Math.round(Math.min(1.45, Math.max(0.75, scale)) * 100) / 100;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

export function mixHex(baseHex: string, targetHex: string, weight: number): string {
  const a = hexToRgb(baseHex);
  const b = hexToRgb(targetHex);
  const w = Math.max(0, Math.min(1, weight));
  return rgbToHex(
    a.r * (1 - w) + b.r * w,
    a.g * (1 - w) + b.g * w,
    a.b * (1 - w) + b.b * w
  );
}

/**
 * Generates coherent light & dark CSS variables from the Brand Identity settings
 * while preserving WCAG-legible contrast for buttons, kickers, and subtle surfaces.
 */
export function buildBrandCssVariables(
  config: Partial<BrandPaletteConfig>,
  mode: ThemeMode
): Record<string, string> {
  const primary = sanitizeHexColor(config.primaryColor, OFFICIAL_LABELLE_PALETTE.primaryColor);
  const secondary = sanitizeHexColor(config.secondaryColor, OFFICIAL_LABELLE_PALETTE.secondaryColor);
  const champagne = sanitizeHexColor(config.champagneColor, OFFICIAL_LABELLE_PALETTE.champagneColor);
  const logoScale = clampLogoScale(config.logoScale);

  if (mode === 'dark') {
    const darkAccent = mixHex(primary, '#A67CE0', 0.25);
    const darkAccentHover = mixHex(darkAccent, '#FFFFFF', 0.14);
    const darkAccentText = mixHex(primary, '#FFFFFF', 0.62);
    const darkKicker = mixHex(primary, '#FFFFFF', 0.5);
    return {
      '--lb-accent': darkAccent,
      '--lb-accent-hover': darkAccentHover,
      '--lb-accent-text': darkAccentText,
      '--lb-accent-kicker': darkKicker,
      '--lb-champagne': champagne,
      '--lb-champagne-soft': mixHex(champagne, '#191324', 0.72),
      '--lb-logo-scale': String(logoScale),
    };
  }

  // Light Mode — Official LA'BELLE Boutique palette
  // Button primary uses a slightly deepened signature lilac on hover, while small text/kickers
  // deepen primary by ~22% so small labels on white/lavender remain crisp and AA-legible.
  const hoverAccent = mixHex(primary, '#2D1C3D', 0.18);
  const textAccent = mixHex(primary, '#2D1C3D', 0.28);
  const softAlt = mixHex(secondary, '#FFFFFF', 0.55);

  return {
    '--lb-accent': primary,
    '--lb-accent-hover': hoverAccent,
    '--lb-accent-text': textAccent,
    '--lb-accent-kicker': textAccent,
    '--lb-surface-soft': secondary,
    '--lb-surface-alt': softAlt,
    '--lb-champagne': champagne,
    '--lb-champagne-soft': mixHex(champagne, '#FFFFFF', 0.72),
    '--lb-logo-scale': String(logoScale),
  };
}

export function applyBrandIdentityToDocument(
  config: Partial<BrandPaletteConfig>,
  mode: ThemeMode
): void {
  if (typeof document === 'undefined') return;
  const vars = buildBrandCssVariables(config, mode);
  const root = document.documentElement;
  for (const [key, val] of Object.entries(vars)) {
    root.style.setProperty(key, val);
  }
}
