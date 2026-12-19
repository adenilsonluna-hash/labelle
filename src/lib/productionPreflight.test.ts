import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateSpineWidthMm,
  computeOpenCoverDimensions,
  mmToPixels,
  runProductionPreflight,
} from './productionPreflight';
import { INITIAL_MOCKUP_PRODUCTS } from './mockupCatalog';

describe('productionPreflight — cálculos gráficos mm/DPI, lombada e validação', () => {
  it('converte milímetros para pixels a 300 DPI corretamente', () => {
    // 25.4 mm at 300 DPI = 300 px
    assert.equal(mmToPixels(25.4, 300), 300);
    // Caneca 200mm at 300 DPI ~ 2362 px
    assert.equal(mmToPixels(200, 300), 2362);
  });

  it('calcula lombada e capa aberta em mm e px proporcionalmente às páginas e gramatura', () => {
    const spine90 = calculateSpineWidthMm(200, 90, 'wire-o');
    const spine120 = calculateSpineWidthMm(200, 120, 'wire-o');
    assert.ok(spine120 > spine90);

    const open = computeOpenCoverDimensions({
      coverWidthMm: 155,
      coverHeightMm: 215,
      bleedMm: 15,
      pageCount: 200,
      paperGsm: 90,
      bindingType: 'wire-o',
      dpi: 300,
    });
    assert.equal(open.totalWidthMm, Number((155 * 2 + spine90 + 30).toFixed(1)));
    assert.equal(open.totalHeightMm, 245);
    assert.ok(open.totalWidthPx > 4000);
  });

  it('sinaliza erro quando arte está ausente ou resolução é baixa, e aprova arquivo completo', () => {
    const mug = INITIAL_MOCKUP_PRODUCTS.find((p) => p.id === 'caneca-branca-325')!;

    const missingArt = runProductionPreflight({
      product: mug,
      hasArtwork: false,
      dpi: 300,
      bleedMm: 3,
      safeMarginMm: 5,
      mirrorEnabled: true,
    });
    assert.equal(missingArt.ready, false);
    assert.ok(missingArt.items.some((i) => i.id === 'artwork-present' && i.status === 'error'));

    const lowResNoMirror = runProductionPreflight({
      product: mug,
      hasArtwork: true,
      artworkPixelWidth: 600,
      artworkPixelHeight: 280,
      dpi: 300,
      bleedMm: 3,
      safeMarginMm: 5,
      mirrorEnabled: false,
    });
    assert.equal(lowResNoMirror.ready, false);
    assert.ok(lowResNoMirror.items.some((i) => i.id === 'sublimation-mirror' && i.status === 'warning'));

    const valid = runProductionPreflight({
      product: mug,
      hasArtwork: true,
      artworkPixelWidth: 2500,
      artworkPixelHeight: 1200,
      dpi: 300,
      bleedMm: 3,
      safeMarginMm: 5,
      mirrorEnabled: true,
    });
    assert.equal(valid.ready, true);
    assert.equal(valid.score, 100);
  });
});
