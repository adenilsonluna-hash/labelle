import test from 'node:test';
import assert from 'node:assert/strict';
import { buildProviderCatalog, selectBestModel } from './aiRouter';

test('Free Mode strictly blocks paid models even when explicitly requested', () => {
  const providers = buildProviderCatalog({
    hasGemini: true,
    hasCloudflare: false,
    hasOpenAI: true,
    hasAnthropic: false,
    hasOllama: false,
  });

  const decision = selectBestModel({
    capability: 'text',
    providers,
    preferredModelId: 'gpt-4o-mini',
    policy: {
      freeModeOnly: true,
      allowPaidWithConfirm: false,
      dailyUsageCount: 0,
      dailyLimit: 100,
      monthlyUsageCount: 0,
      monthlyLimit: 2000,
    },
  });

  assert.equal(decision.allowed, false);
  assert.match(decision.reason, /MODO 100% GRATUITO/i);
  assert.equal(decision.suggestedAlternative?.tier, 'gratuito');
});

test('Auto router chooses free Google Gemini model for text and vision tasks first', () => {
  const providers = buildProviderCatalog({
    hasGemini: true,
    hasCloudflare: false,
    hasOpenAI: true,
    hasAnthropic: true,
    hasOllama: false,
  });

  const textRoute = selectBestModel({
    capability: 'text',
    providers,
    preferredModelId: 'auto',
    policy: {
      freeModeOnly: true,
      allowPaidWithConfirm: false,
      dailyUsageCount: 5,
      dailyLimit: 100,
      monthlyUsageCount: 10,
      monthlyLimit: 2000,
    },
  });

  assert.equal(textRoute.allowed, true);
  assert.equal(textRoute.provider, 'google');
  assert.equal(textRoute.model?.tier, 'gratuito');

  const visionRoute = selectBestModel({
    capability: 'vision',
    providers,
    preferredModelId: 'auto',
    policy: {
      freeModeOnly: true,
      allowPaidWithConfirm: false,
      dailyUsageCount: 5,
      dailyLimit: 100,
      monthlyUsageCount: 10,
      monthlyLimit: 2000,
    },
  });

  assert.equal(visionRoute.allowed, true);
  assert.equal(visionRoute.model?.capabilities.includes('vision'), true);
});

test('Paid image generation requires disabling Free Mode AND explicit user confirmation', () => {
  const providers = buildProviderCatalog({
    hasGemini: true,
    hasCloudflare: false,
    hasOpenAI: false,
    hasAnthropic: false,
    hasOllama: false,
  });

  const blockedInFree = selectBestModel({
    capability: 'image_gen',
    providers,
    preferredModelId: 'auto',
    policy: {
      freeModeOnly: true,
      allowPaidWithConfirm: true,
      paidConfirmedByUser: true,
      dailyUsageCount: 0,
      dailyLimit: 100,
      monthlyUsageCount: 0,
      monthlyLimit: 2000,
    },
  });
  assert.equal(blockedInFree.allowed, false);

  const needsConfirm = selectBestModel({
    capability: 'image_gen',
    providers,
    preferredModelId: 'auto',
    policy: {
      freeModeOnly: false,
      allowPaidWithConfirm: true,
      paidConfirmedByUser: false,
      dailyUsageCount: 0,
      dailyLimit: 100,
      monthlyUsageCount: 0,
      monthlyLimit: 2000,
    },
  });
  assert.equal(needsConfirm.allowed, false);
  assert.equal(needsConfirm.requiresPaidConfirmation, true);

  const confirmed = selectBestModel({
    capability: 'image_gen',
    providers,
    preferredModelId: 'auto',
    policy: {
      freeModeOnly: false,
      allowPaidWithConfirm: true,
      paidConfirmedByUser: true,
      dailyUsageCount: 0,
      dailyLimit: 100,
      monthlyUsageCount: 0,
      monthlyLimit: 2000,
    },
  });
  assert.equal(confirmed.allowed, true);
  assert.equal(confirmed.model?.id, 'gemini-3.1-flash-lite-image');
});

test('Daily quota limit blocks calls regardless of tier', () => {
  const providers = buildProviderCatalog({
    hasGemini: true,
    hasCloudflare: true,
    hasOpenAI: false,
    hasAnthropic: false,
    hasOllama: false,
  });

  const limited = selectBestModel({
    capability: 'text',
    providers,
    policy: {
      freeModeOnly: true,
      allowPaidWithConfirm: false,
      dailyUsageCount: 50,
      dailyLimit: 50,
      monthlyUsageCount: 50,
      monthlyLimit: 1000,
    },
  });

  assert.equal(limited.allowed, false);
  assert.match(limited.reason, /Limite diário/i);
});
