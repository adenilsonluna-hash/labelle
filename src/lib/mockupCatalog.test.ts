import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createCustomMockupProduct,
  filterMockupProducts,
  INITIAL_MOCKUP_PRODUCTS,
  INITIAL_MOCKUP_SCENARIOS,
} from './mockupCatalog';

describe('mockupCatalog — biblioteca de produtos e produtos personalizados', () => {
  it('contém pelo menos 30 modelos distribuídos nas 3 categorias oficiais', () => {
    assert.ok(INITIAL_MOCKUP_PRODUCTS.length >= 30);
    const cats = new Set(INITIAL_MOCKUP_PRODUCTS.map((p) => p.category));
    assert.ok(cats.has('canecas-sublimacao'));
    assert.ok(cats.has('papelaria-personalizada'));
    assert.ok(cats.has('presentes-personalizados'));
    assert.ok(INITIAL_MOCKUP_SCENARIOS.length >= 8);
  });

  it('filtra por categoria e busca textual', () => {
    const mugs = filterMockupProducts(INITIAL_MOCKUP_PRODUCTS, 'canecas-sublimacao', 'mágica');
    assert.equal(mugs.length, 1);
    assert.equal(mugs[0].id, 'caneca-magica');

    const agendas = filterMockupProducts(INITIAL_MOCKUP_PRODUCTS, 'papelaria-personalizada', 'caderneta');
    assert.ok(agendas.length >= 2);
  });

  it('cria novos produtos personalizados sem reconstruir o módulo', () => {
    const custom = createCustomMockupProduct({
      name: 'Caneca Cônica 350ml',
      category: 'canecas-sublimacao',
      geometry: 'mug',
      widthMm: 210,
      heightMm: 100,
      mirrorForPrint: true,
    });
    assert.equal(custom.isCustom, true);
    assert.equal(custom.mirrorForPrint, true);
    assert.equal(custom.widthMm, 210);
    assert.equal(custom.categoryLabel, 'Canecas e Sublimação');
  });
});
