import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_PRODUCTS,
  buildWhatsAppOrderLink,
  filterProducts,
  formatBRL,
  getEffectivePrice,
  isOnPromotion,
  slugify,
  summarizeOrdersRevenue,
} from './catalogUtils';
import type { Order } from '../types';

test('formatBRL formats Brazilian Real currency cleanly', () => {
  const formatted = formatBRL(98.9);
  assert.match(formatted, /98,90/);
  assert.match(formatted, /R\$/);
});

test('slugify removes accents and normalizes spacing', () => {
  assert.equal(slugify('Agenda Personalizada Lilás 2026!'), 'agenda-personalizada-lilas-2026');
});

test('WhatsApp order link uses promotional price when active and includes product name & link', () => {
  const agenda = INITIAL_PRODUCTS[0];
  assert.equal(isOnPromotion(agenda), true);
  assert.equal(getEffectivePrice(agenda), 98.9);

  const { url, message } = buildWhatsAppOrderLink({
    whatsappNumber: '+55 (11) 98888-7777',
    product: agenda,
    baseUrl: 'https://labelle.app',
  });

  assert.ok(url.startsWith('https://wa.me/5511988887777?text='));
  assert.match(message, /Agenda Personalizada Linho Lavanda/);
  assert.match(message, /98,90/);
  assert.match(message, /https:\/\/labelle\.app\/\?produto=agenda-personalizada-linho-lavanda/);
});

test('filterProducts filters by category, occasion, search query, and active/promo/gift flags', () => {
  const agendas = filterProducts(INITIAL_PRODUCTS, { category: 'Agendas', onlyActive: true });
  assert.equal(agendas.length, 1);
  assert.equal(agendas[0].id, 'prod-agenda-lavanda-2026');

  const promos = filterProducts(INITIAL_PRODUCTS, { onlyPromo: true });
  assert.equal(promos.length, 5);

  const baby = filterProducts(INITIAL_PRODUCTS, { occasion: 'Maternidade & Bebê' });
  assert.equal(baby.length, 1);
  assert.equal(baby[0].id, 'prod-caderneta-bebe-lavanda');

  const searched = filterProducts(INITIAL_PRODUCTS, { search: 'porcelana' });
  assert.equal(searched.length, 1);
  assert.equal(searched[0].category, 'Canecas personalizadas');
});

test('summarizeOrdersRevenue excludes cancelled orders and counts statuses accurately', () => {
  const orders: Order[] = [
    { id: '1', customerName: 'Ana', customerPhone: '1199', productIds: [], itemsSummary: 'Agenda', totalValue: 100, status: 'Novo', notes: '' },
    { id: '2', customerName: 'Bia', customerPhone: '1188', productIds: [], itemsSummary: 'Caneca', totalValue: 50, status: 'Em produção', notes: '' },
    { id: '3', customerName: 'Clara', customerPhone: '1177', productIds: [], itemsSummary: 'Kit', totalValue: 120, status: 'Entregue', notes: '' },
    { id: '4', customerName: 'Dani', customerPhone: '1166', productIds: [], itemsSummary: 'Caderno', totalValue: 90, status: 'Cancelado', notes: '' },
  ];

  const summary = summarizeOrdersRevenue(orders);
  assert.equal(summary.totalActiveValue, 270);
  assert.equal(summary.pendingCount, 1);
  assert.equal(summary.inProductionCount, 1);
  assert.equal(summary.deliveredCount, 1);
});
