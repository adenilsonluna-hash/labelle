import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_PRODUCTS } from './catalogUtils';
import {
  addProductToBag,
  buildMultiItemWhatsAppOrderLink,
  calculateBagSummary,
  updateBagQuantity,
} from './orderBag';

test('addProductToBag merges identical items and separates distinct personalizations', () => {
  const agenda = INITIAL_PRODUCTS[0];
  let bag = addProductToBag([], agenda, 1);
  bag = addProductToBag(bag, agenda, 2);
  assert.equal(bag.length, 1);
  assert.equal(bag[0].quantity, 3);

  bag = addProductToBag(bag, agenda, 1, {
    customName: 'Maria Clara',
    finish: 'Dourado',
    fabricTone: 'Lilás Lavanda',
    note: 'Miolo datado 2026',
  });
  assert.equal(bag.length, 2);
  assert.equal(bag[1].personalization?.customName, 'Maria Clara');
});

test('calculateBagSummary computes accurate subtotal and 5% Pix discount', () => {
  const agenda = INITIAL_PRODUCTS.find((p) => p.name.includes('Agenda'))!; // promo 98.90
  const caneca = INITIAL_PRODUCTS.find((p) => p.name.includes('Caneca'))!; // promo 46.90
  let bag = addProductToBag([], agenda, 1);
  bag = addProductToBag(bag, caneca, 2);

  const summary = calculateBagSummary(bag);
  assert.equal(summary.totalItems, 3);
  assert.equal(summary.subtotal, 192.7);
  assert.equal(summary.pixDiscount, 9.64);
  assert.equal(summary.pixTotal, 183.06);
});

test('updateBagQuantity removes item when quantity drops to zero', () => {
  const agenda = INITIAL_PRODUCTS[0];
  const bag = addProductToBag([], agenda, 1);
  const updated = updateBagQuantity(bag, bag[0].key, -1);
  assert.equal(updated.length, 0);
});

test('buildMultiItemWhatsAppOrderLink includes all items, personalizations, and Pix total', () => {
  const agenda = INITIAL_PRODUCTS[0];
  const bag = addProductToBag([], agenda, 1, {
    customName: 'Ana Luiza',
    finish: 'Rosé',
    fabricTone: 'Ametista Noite',
    note: '',
  });
  const res = buildMultiItemWhatsAppOrderLink({
    whatsappNumber: '5511988887777',
    brandName: 'LA’BELLE',
    items: bag,
    baseUrl: 'https://labelle.exemplo.com',
  });
  assert.ok(res.url.startsWith('https://wa.me/5511988887777?text='));
  assert.ok(res.message.includes('Ana Luiza'));
  assert.ok(res.message.includes('Rosé'));
  assert.ok(res.message.includes('Ametista Noite'));
  assert.ok(res.message.includes('Pix (5% OFF)'));
});
