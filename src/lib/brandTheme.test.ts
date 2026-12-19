import test from 'node:test';
import assert from 'node:assert/strict';
import {
  OFFICIAL_LABELLE_PALETTE,
  buildBrandCssVariables,
  clampLogoScale,
  mixHex,
  sanitizeHexColor,
} from './brandTheme';

test('OFFICIAL_LABELLE_PALETTE matches exact official brand hex tokens', () => {
  assert.equal(OFFICIAL_LABELLE_PALETTE.primaryColor, '#9874B8');
  assert.equal(OFFICIAL_LABELLE_PALETTE.secondaryColor, '#E9DDF2');
  assert.equal(OFFICIAL_LABELLE_PALETTE.champagneColor, '#D8C2A0');
  assert.equal(OFFICIAL_LABELLE_PALETTE.logoScale, 1);
});

test('sanitizeHexColor preserves valid 6-digit hex and falls back safely on invalid values', () => {
  assert.equal(sanitizeHexColor('#9874b8', '#000000'), '#9874B8');
  assert.equal(sanitizeHexColor('  #d8c2a0  ', '#000000'), '#D8C2A0');
  assert.equal(sanitizeHexColor('not-a-color', '#9874B8'), '#9874B8');
  assert.equal(sanitizeHexColor(undefined, '#E9DDF2'), '#E9DDF2');
});

test('clampLogoScale bounds logo scaling cleanly without distortion', () => {
  assert.equal(clampLogoScale(undefined), 1);
  assert.equal(clampLogoScale(0.2), 0.75);
  assert.equal(clampLogoScale(2.5), 1.45);
  assert.equal(clampLogoScale(1.2), 1.2);
});

test('buildBrandCssVariables produces distinct light and dark token sets preserving champagne accent', () => {
  const lightVars = buildBrandCssVariables(OFFICIAL_LABELLE_PALETTE, 'light');
  assert.equal(lightVars['--lb-accent'], '#9874B8');
  assert.equal(lightVars['--lb-surface-soft'], '#E9DDF2');
  assert.equal(lightVars['--lb-champagne'], '#D8C2A0');
  assert.notEqual(lightVars['--lb-accent-text'], lightVars['--lb-accent']);

  const darkVars = buildBrandCssVariables(OFFICIAL_LABELLE_PALETTE, 'dark');
  assert.equal(darkVars['--lb-champagne'], '#D8C2A0');
  assert.notEqual(darkVars['--lb-accent-text'], lightVars['--lb-accent-text']);
});

test('mixHex interpolates cleanly between colors', () => {
  assert.equal(mixHex('#000000', '#FFFFFF', 0), '#000000');
  assert.equal(mixHex('#000000', '#FFFFFF', 1), '#FFFFFF');
  assert.equal(mixHex('#000000', '#FFFFFF', 0.5), '#808080');
});
