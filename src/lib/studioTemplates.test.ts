import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_STORE_SETTINGS, INITIAL_PRODUCTS } from './catalogUtils';
import {
  STUDIO_FORMATS,
  createCanvasTemplate,
  createHistory,
  pushHistory,
  redoHistory,
  undoHistory,
} from './studioTemplates';

test('createCanvasTemplate respects format dimensions and preserves official product price', () => {
  const storyFormat = STUDIO_FORMATS.find((f) => f.id === 'story-status')!;
  const state = createCanvasTemplate({
    format: storyFormat,
    style: 'Elegante',
    product: INITIAL_PRODUCTS[0],
    settings: DEFAULT_STORE_SETTINGS,
  });

  assert.equal(state.width, 1080);
  assert.equal(state.height, 1920);
  const priceBadge = state.elements.find((el) => el.id === 'el-price');
  assert.ok(priceBadge?.text?.includes('98,90'));
});

test('History stack supports undo and redo cleanly', () => {
  let h = createHistory(1);
  h = pushHistory(h, 2);
  h = pushHistory(h, 3);
  assert.equal(h.present, 3);

  h = undoHistory(h);
  assert.equal(h.present, 2);

  h = undoHistory(h);
  assert.equal(h.present, 1);

  h = redoHistory(h);
  assert.equal(h.present, 2);
});
