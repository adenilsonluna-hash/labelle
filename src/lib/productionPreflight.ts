import type { MockupProductSpec, PreflightItem, PreflightReport } from '../types';

export function mmToPixels(mm: number, dpi = 300): number {
  return Math.round((mm / 25.4) * dpi);
}

export function pixelsToMm(px: number, dpi = 300): number {
  return Number(((px / dpi) * 25.4).toFixed(1));
}

/**
 * Computes physical spine width in millimeters based on page count, paper GSM, and binding style.
 */
export function calculateSpineWidthMm(
  pageCount: number,
  paperGsm: 75 | 90 | 120 = 90,
  bindingType: 'wire-o' | 'espiral' | 'costurado' | 'fichario' = 'wire-o'
): number {
  const sheets = Math.max(10, Math.ceil(pageCount / 2));
  // Average caliper per sheet in mm: 75g ~ 0.095mm, 90g ~ 0.115mm, 120g ~ 0.15mm
  const sheetThickness = paperGsm === 120 ? 0.15 : paperGsm === 90 ? 0.115 : 0.095;
  const blockMm = sheets * sheetThickness;
  const coverAllowance = bindingType === 'fichario' ? 12 : bindingType === 'wire-o' || bindingType === 'espiral' ? 6 : 4;
  return Number(Math.max(8, Math.min(60, blockMm + coverAllowance)).toFixed(1));
}

export interface OpenCoverDimensions {
  frontWidthMm: number;
  backWidthMm: number;
  spineWidthMm: number;
  heightMm: number;
  bleedMm: number;
  totalWidthMm: number;
  totalHeightMm: number;
  totalWidthPx: number;
  totalHeightPx: number;
}

export function computeOpenCoverDimensions(params: {
  coverWidthMm: number;
  coverHeightMm: number;
  bleedMm: number;
  pageCount: number;
  paperGsm: 75 | 90 | 120;
  bindingType: 'wire-o' | 'espiral' | 'costurado' | 'fichario';
  dpi?: number;
}): OpenCoverDimensions {
  const dpi = params.dpi ?? 300;
  const spineWidthMm = calculateSpineWidthMm(params.pageCount, params.paperGsm, params.bindingType);
  const totalWidthMm = Number(
    (params.coverWidthMm * 2 + spineWidthMm + params.bleedMm * 2).toFixed(1)
  );
  const totalHeightMm = Number((params.coverHeightMm + params.bleedMm * 2).toFixed(1));
  return {
    frontWidthMm: params.coverWidthMm,
    backWidthMm: params.coverWidthMm,
    spineWidthMm,
    heightMm: params.coverHeightMm,
    bleedMm: params.bleedMm,
    totalWidthMm,
    totalHeightMm,
    totalWidthPx: mmToPixels(totalWidthMm, dpi),
    totalHeightPx: mmToPixels(totalHeightMm, dpi),
  };
}

export interface PreflightInput {
  product: MockupProductSpec;
  hasArtwork: boolean;
  artworkPixelWidth?: number;
  artworkPixelHeight?: number;
  dpi: number;
  bleedMm: number;
  safeMarginMm: number;
  mirrorEnabled: boolean;
  pageCount?: number;
  impositionMode?: 'single' | 'duplex' | 'booklet';
}

export function runProductionPreflight(input: PreflightInput): PreflightReport {
  const items: PreflightItem[] = [];
  const totalWmm = input.product.widthMm + input.bleedMm * 2;
  const totalHmm = input.product.heightMm + input.bleedMm * 2;
  const targetPixels = {
    width: mmToPixels(totalWmm, input.dpi),
    height: mmToPixels(totalHmm, input.dpi),
  };

  // 1. Artwork presence
  if (!input.hasArtwork) {
    items.push({
      id: 'artwork-present',
      label: 'Arte carregada',
      status: 'error',
      detail: 'Nenhuma arte aplicada ao gabarito. Envie uma imagem ou gere no Estúdio.',
    });
  } else {
    items.push({
      id: 'artwork-present',
      label: 'Arte carregada',
      status: 'ok',
      detail: 'Arte vinculada ao molde do produto.',
    });
  }

  // 2. Resolution / Effective DPI
  let effectiveDpi: number | null = null;
  if (input.hasArtwork && input.artworkPixelWidth && input.artworkPixelHeight) {
    const dpiX = (input.artworkPixelWidth / totalWmm) * 25.4;
    const dpiY = (input.artworkPixelHeight / totalHmm) * 25.4;
    effectiveDpi = Math.round(Math.min(dpiX, dpiY));
    if (effectiveDpi >= 250) {
      items.push({
        id: 'resolution',
        label: 'Resolução de impressão',
        status: 'ok',
        detail: `Resolução efetiva de ${effectiveDpi} DPI (excelente para impressão nítida).`,
      });
    } else if (effectiveDpi >= 150) {
      items.push({
        id: 'resolution',
        label: 'Resolução de impressão',
        status: 'warning',
        detail: `Resolução efetiva de ${effectiveDpi} DPI. Recomendado >= 250 DPI para máxima nitidez.`,
      });
    } else {
      items.push({
        id: 'resolution',
        label: 'Resolução de impressão',
        status: 'error',
        detail: `Resolução baixa (${effectiveDpi} DPI). Use uma imagem com pelo menos ${targetPixels.width} × ${targetPixels.height} px.`,
      });
    }
  } else if (input.hasArtwork) {
    items.push({
      id: 'resolution',
      label: 'Resolução de saída',
      status: 'ok',
      detail: `Exportação configurada em ${input.dpi} DPI (${targetPixels.width} × ${targetPixels.height} px).`,
    });
  }

  // 3. Bleed / Sangria
  if (input.bleedMm >= 3) {
    items.push({
      id: 'bleed',
      label: 'Sangria de corte',
      status: 'ok',
      detail: `Sangria configurada em ${input.bleedMm} mm em cada borda.`,
    });
  } else {
    items.push({
      id: 'bleed',
      label: 'Sangria de corte',
      status: 'warning',
      detail: 'Sangria menor que 3 mm pode deixar filetes brancos após o refile.',
    });
  }

  // 4. Safe margin
  if (input.safeMarginMm >= 4) {
    items.push({
      id: 'safe-margin',
      label: 'Área segura',
      status: 'ok',
      detail: `Margem de segurança de ${input.safeMarginMm} mm protegendo textos e logos.`,
    });
  } else {
    items.push({
      id: 'safe-margin',
      label: 'Área segura',
      status: 'warning',
      detail: 'Margem de segurança reduzida (< 4 mm). Afaste textos importantes das bordas.',
    });
  }

  // 5. Sublimation mirror check
  if (input.product.mirrorForPrint) {
    if (input.mirrorEnabled) {
      items.push({
        id: 'sublimation-mirror',
        label: 'Espelhamento para sublimação',
        status: 'ok',
        detail: 'Espelhamento horizontal ativado corretamente para prensa térmica.',
      });
    } else {
      items.push({
        id: 'sublimation-mirror',
        label: 'Espelhamento para sublimação',
        status: 'warning',
        detail: 'Produto sublimável sem espelhamento ativado. Ative antes de imprimir o transfer.',
      });
    }
  }

  // 6. Page count parity (for stationery/planners)
  if (typeof input.pageCount === 'number' && input.pageCount > 0) {
    if (input.impositionMode === 'booklet' && input.pageCount % 4 !== 0) {
      items.push({
        id: 'page-parity',
        label: 'Imposição em livreto',
        status: 'warning',
        detail: `${input.pageCount} páginas serão completadas automaticamente para múltiplo de 4 na exportação.`,
      });
    } else if (input.impositionMode === 'duplex' && input.pageCount % 2 !== 0) {
      items.push({
        id: 'page-parity',
        label: 'Impressão frente e verso',
        status: 'warning',
        detail: `${input.pageCount} páginas: uma página em branco será adicionada no final para fechar o verso.`,
      });
    } else {
      items.push({
        id: 'page-parity',
        label: 'Paginação de impressão',
        status: 'ok',
        detail: `${input.pageCount} páginas prontas para impressão (${input.impositionMode || 'frente e verso'}).`,
      });
    }
  }

  const errorCount = items.filter((i) => i.status === 'error').length;
  const warningCount = items.filter((i) => i.status === 'warning').length;
  const score = Math.max(0, Math.min(100, 100 - errorCount * 35 - warningCount * 12));

  return {
    ready: errorCount === 0,
    score,
    effectiveDpi,
    targetPixels,
    items,
  };
}
