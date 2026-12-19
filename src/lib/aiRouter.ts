import type { AiCapability, AiModelInfo, AiProviderId, AiProviderStatus, AiTier } from '../types';

export interface RouterPolicy {
  freeModeOnly: boolean;
  allowPaidWithConfirm: boolean;
  paidConfirmedByUser?: boolean;
  dailyUsageCount: number;
  dailyLimit: number;
  monthlyUsageCount: number;
  monthlyLimit: number;
}

export interface RouteDecision {
  allowed: boolean;
  model: AiModelInfo | null;
  provider: AiProviderId | null;
  reason: string;
  requiresPaidConfirmation?: boolean;
  suggestedAlternative?: AiModelInfo | null;
}

export const OFFICIAL_AI_MODELS: AiModelInfo[] = [
  // Google Gemini & Nano Banana
  {
    id: 'gemini-4-hydrogen',
    name: 'Gemini 4 Flash (Hydrogen)',
    provider: 'google',
    tier: 'gratuito',
    capabilities: ['text', 'vision'],
    freeQuotaNote: 'Cota gratuita disponível no Google AI Studio conforme limites oficiais do plano gratuito.',
    estimatedCostPerReqUsd: 0,
    speedRating: 'rápido',
    available: true,
  },
  {
    id: 'gemini-3.5-flash-lite',
    name: 'Gemini 3.5 Flash Lite',
    provider: 'google',
    tier: 'gratuito',
    capabilities: ['text', 'vision'],
    freeQuotaNote: 'Modelo leve de alta velocidade com franquia gratuita disponível.',
    estimatedCostPerReqUsd: 0,
    speedRating: 'rápido',
    available: true,
  },
  {
    id: 'gemini-3.1-flash-lite-image',
    name: 'Nano Banana (Gemini Flash Image)',
    provider: 'google',
    tier: 'premium',
    capabilities: ['image_gen', 'image_edit'],
    freeQuotaNote: 'Requer chave com faturamento ativo no Google AI Studio para geração de imagens.',
    estimatedCostPerReqUsd: 0.039,
    speedRating: 'rápido',
    available: true,
  },
  {
    id: 'gemini-nano-banana-3',
    name: 'Nano Banana Pro / 3 (Alta Resolução)',
    provider: 'google',
    tier: 'premium',
    capabilities: ['image_gen', 'image_edit'],
    freeQuotaNote: 'Geração de alta resolução (1K–4K) mediante créditos/faturamento autorizado.',
    estimatedCostPerReqUsd: 0.08,
    speedRating: 'avançado',
    available: true,
  },
  // Cloudflare Workers AI
  {
    id: '@cf/meta/llama-3.1-8b-instruct',
    name: 'Llama 3.1 8B (Cloudflare Workers AI)',
    provider: 'cloudflare',
    tier: 'gratuito',
    capabilities: ['text'],
    freeQuotaNote: '10.000 Neurons gratuitos por dia na franquia oficial da Cloudflare.',
    estimatedCostPerReqUsd: 0,
    speedRating: 'rápido',
    available: true,
  },
  {
    id: '@cf/black-forest-labs/flux-1-schnell',
    name: 'FLUX.1 Schnell (Cloudflare Workers AI)',
    provider: 'cloudflare',
    tier: 'gratuito',
    capabilities: ['image_gen'],
    freeQuotaNote: 'Incluído na cota diária gratuita de Neurons do Workers AI (sujeito ao limite diário).',
    estimatedCostPerReqUsd: 0,
    speedRating: 'equilibrado',
    available: true,
  },
  // Local Models (Ollama)
  {
    id: 'llama3.2',
    name: 'Llama 3.2 (Ollama Local)',
    provider: 'ollama',
    tier: 'local',
    capabilities: ['text'],
    freeQuotaNote: 'Execução em infraestrutura própria sem cobrança por requisição (sujeito a hardware/energia).',
    estimatedCostPerReqUsd: 0,
    speedRating: 'equilibrado',
    available: true,
  },
  {
    id: 'llava',
    name: 'LLaVA Vision (Ollama Local)',
    provider: 'ollama',
    tier: 'local',
    capabilities: ['text', 'vision'],
    freeQuotaNote: 'Análise visual local via servidor Ollama configurado.',
    estimatedCostPerReqUsd: 0,
    speedRating: 'equilibrado',
    available: true,
  },
  // OpenAI
  {
    id: 'gpt-4o-mini',
    name: 'GPT-4o mini (ChatGPT API)',
    provider: 'openai',
    tier: 'premium',
    capabilities: ['text', 'vision'],
    freeQuotaNote: 'API paga por uso ou créditos vinculados a conta elegível OpenAI.',
    estimatedCostPerReqUsd: 0.002,
    speedRating: 'rápido',
    available: true,
  },
  {
    id: 'gpt-image-1',
    name: 'OpenAI GPT Image 1',
    provider: 'openai',
    tier: 'premium',
    capabilities: ['image_gen', 'image_edit'],
    freeQuotaNote: 'Geração e edição de imagens mediante créditos de API OpenAI.',
    estimatedCostPerReqUsd: 0.04,
    speedRating: 'avançado',
    available: true,
  },
  // Anthropic
  {
    id: 'claude-3-5-haiku-latest',
    name: 'Claude 3.5 Haiku (Anthropic)',
    provider: 'anthropic',
    tier: 'premium',
    capabilities: ['text'],
    freeQuotaNote: 'Cobrança por tokens na API da Anthropic; excelente para redação e campanhas.',
    estimatedCostPerReqUsd: 0.003,
    speedRating: 'rápido',
    available: true,
  },
];

export function buildProviderCatalog(envFlags: {
  hasGemini: boolean;
  hasCloudflare: boolean;
  hasOpenAI: boolean;
  hasAnthropic: boolean;
  hasOllama: boolean;
  lastCheckedAt?: string | null;
}): AiProviderStatus[] {
  const checked = envFlags.lastCheckedAt ?? null;
  const modelsBy = (p: AiProviderId) => OFFICIAL_AI_MODELS.filter((m) => m.provider === p);

  return [
    {
      id: 'google',
      name: 'Google Gemini & Nano Banana',
      description: 'Textos comerciais, análise multimodal de fotografias de produtos e geração/edição de imagens Nano Banana.',
      connectionType: 'Credencial segura no servidor (Google AI Studio)',
      envVarHint: 'GEMINI_API_KEY',
      connected: envFlags.hasGemini,
      enabled: envFlags.hasGemini,
      tierSummary: 'Gratuito (Texto/Visão) + Premium (Nano Banana Imagens)',
      freeQuotaInfo: 'Gemini 4 Flash e Flash Lite possuem cota gratuita oficial; Nano Banana exige faturamento autorizado.',
      limitsNote: 'Respeita limites de requisições por minuto e cotas diárias oficiais do Google.',
      lastCheckedAt: checked,
      models: modelsBy('google'),
    },
    {
      id: 'cloudflare',
      name: 'Cloudflare Workers AI',
      description: 'Prioridade gratuita para textos rápidos, legendas e geração de imagens via modelos abertos (Llama e FLUX).',
      connectionType: 'Credenciais de projeto no servidor (Account ID + API Token)',
      envVarHint: 'CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_API_TOKEN',
      connected: envFlags.hasCloudflare,
      enabled: envFlags.hasCloudflare,
      tierSummary: 'Gratuito (10.000 Neurons/dia)',
      freeQuotaInfo: 'Franquia diária gratuita de 10.000 Neurons renovada diariamente pela Cloudflare.',
      limitsNote: 'Quando a franquia diária esgotar, o Modo 100% Gratuito bloqueia cobranças excedentes.',
      lastCheckedAt: checked,
      models: modelsBy('cloudflare'),
    },
    {
      id: 'ollama',
      name: 'Modelos Locais (Ollama)',
      description: 'Execução de modelos abertos em servidor próprio sem tarifa por requisição de provedor externo.',
      connectionType: 'Integração local via endpoint seguro',
      envVarHint: 'OLLAMA_BASE_URL',
      connected: envFlags.hasOllama,
      enabled: envFlags.hasOllama,
      tierSummary: 'Local (Sem tarifa por requisição)',
      freeQuotaInfo: 'Sem cota de API externa; sujeito apenas aos recursos de hardware, energia e hospedagem.',
      limitsNote: 'Requer instância Ollama acessível pelo servidor.',
      lastCheckedAt: checked,
      models: modelsBy('ollama'),
    },
    {
      id: 'openai',
      name: 'OpenAI (ChatGPT API)',
      description: 'Modelos GPT para redação comercial avançada, análise visual de produtos e geração/edição de imagens.',
      connectionType: 'API Key criptografada no servidor (Settings > Secrets)',
      envVarHint: 'OPENAI_API_KEY',
      connected: envFlags.hasOpenAI,
      enabled: envFlags.hasOpenAI,
      tierSummary: 'Premium Conectado (Créditos de API)',
      freeQuotaInfo: 'Assinatura do ChatGPT Plus não libera automaticamente a API; requer créditos ou plano API elegível.',
      limitsNote: 'Bloqueado automaticamente enquanto o Modo 100% Gratuito estiver ativo.',
      lastCheckedAt: checked,
      models: modelsBy('openai'),
    },
    {
      id: 'anthropic',
      name: 'Anthropic (Claude)',
      description: 'Produção editorial refinada, planejamento estratégico de campanhas e revisão de atendimento.',
      connectionType: 'API Key criptografada no servidor (Settings > Secrets)',
      envVarHint: 'ANTHROPIC_API_KEY',
      connected: envFlags.hasAnthropic,
      enabled: envFlags.hasAnthropic,
      tierSummary: 'Premium Conectado (Créditos de API)',
      freeQuotaInfo: 'Cobrança conforme consumo oficial na API da Anthropic.',
      limitsNote: 'Utilizado apenas com autorização expressa fora do Modo 100% Gratuito.',
      lastCheckedAt: checked,
      models: modelsBy('anthropic'),
    },
  ];
}

const TIER_PRIORITY: Record<AiTier, number> = {
  gratuito: 0,
  local: 1,
  premium: 2,
};

/**
 * Smart AI Router ("IA AUTOMÁTICA — ESCOLHA INTELIGENTE")
 * Enforces:
 * 1. Daily and monthly usage caps.
 * 2. Capability matching (text / vision / image_gen / image_edit).
 * 3. Free-first priority (gratuito -> local -> premium).
 * 4. Strict Free Mode enforcement: NEVER selects a paid model automatically.
 */
export function selectBestModel(params: {
  capability: AiCapability;
  providers: AiProviderStatus[];
  policy: RouterPolicy;
  preferredModelId?: string;
}): RouteDecision {
  const { capability, providers, policy, preferredModelId } = params;

  if (policy.dailyLimit > 0 && policy.dailyUsageCount >= policy.dailyLimit) {
    return {
      allowed: false,
      model: null,
      provider: null,
      reason: `Limite diário de IA atingido (${policy.dailyUsageCount}/${policy.dailyLimit} requisições). Ajuste o limite em Configurações ou aguarde a renovação diária.`,
    };
  }

  if (policy.monthlyLimit > 0 && policy.monthlyUsageCount >= policy.monthlyLimit) {
    return {
      allowed: false,
      model: null,
      provider: null,
      reason: `Limite mensal de IA atingido (${policy.monthlyUsageCount}/${policy.monthlyLimit} requisições).`,
    };
  }

  const connectedProviders = new Set(
    providers.filter((p) => p.connected && p.enabled).map((p) => p.id)
  );

  const capableModels = providers
    .filter((p) => connectedProviders.has(p.id))
    .flatMap((p) => p.models)
    .filter((m) => m.available && m.capabilities.includes(capability));

  if (capableModels.length === 0) {
    return {
      allowed: false,
      model: null,
      provider: null,
      reason: `Nenhum provedor conectado possui suporte ativo para a capacidade "${capability}". Conecte um provedor compatível na Central de IAs.`,
    };
  }

  // If a specific model was requested by the user
  if (preferredModelId && preferredModelId !== 'auto') {
    const chosen = capableModels.find((m) => m.id === preferredModelId);
    if (!chosen) {
      return {
        allowed: false,
        model: null,
        provider: null,
        reason: `O modelo selecionado (${preferredModelId}) não está conectado ou não suporta "${capability}".`,
      };
    }

    if (chosen.tier === 'premium') {
      if (policy.freeModeOnly) {
        const freeAlt = capableModels.find((m) => m.tier === 'gratuito' || m.tier === 'local') ?? null;
        return {
          allowed: false,
          model: null,
          provider: null,
          reason: `MODO 100% GRATUITO ativo: o modelo "${chosen.name}" exige créditos pagos e foi bloqueado automaticamente.`,
          suggestedAlternative: freeAlt,
        };
      }
      if (!policy.allowPaidWithConfirm || !policy.paidConfirmedByUser) {
        return {
          allowed: false,
          model: chosen,
          provider: chosen.provider,
          requiresPaidConfirmation: true,
          reason: `O modelo "${chosen.name}" é um serviço pago (custo estimado US$ ${chosen.estimatedCostPerReqUsd.toFixed(3)}/req) e exige sua confirmação explícita antes de executar.`,
        };
      }
    }

    return {
      allowed: true,
      model: chosen,
      provider: chosen.provider,
      reason: `Modelo selecionado diretamente: ${chosen.name} (${chosen.tier}).`,
    };
  }

  // Auto-routing: prioritize gratuito -> local -> premium
  const sorted = [...capableModels].sort((a, b) => {
    const tierDiff = TIER_PRIORITY[a.tier] - TIER_PRIORITY[b.tier];
    if (tierDiff !== 0) return tierDiff;
    // Prefer Cloudflare or Google free tier first
    const prefOrder: Record<AiProviderId, number> = {
      google: 0,
      cloudflare: 1,
      ollama: 2,
      openai: 3,
      anthropic: 4,
      custom: 5,
    };
    return prefOrder[a.provider] - prefOrder[b.provider];
  });

  const best = sorted[0];
  if (best.tier === 'premium') {
    if (policy.freeModeOnly) {
      return {
        allowed: false,
        model: null,
        provider: null,
        reason: `MODO 100% GRATUITO ativo: não há modelo gratuito conectado com suporte a "${capability}". Nenhuma chamada paga foi executada.`,
      };
    }
    if (!policy.allowPaidWithConfirm || !policy.paidConfirmedByUser) {
      return {
        allowed: false,
        model: best,
        provider: best.provider,
        requiresPaidConfirmation: true,
        reason: `A única opção conectada para "${capability}" é o modelo premium "${best.name}". Confirme para autorizar o uso pago.`,
      };
    }
  }

  return {
    allowed: true,
    model: best,
    provider: best.provider,
    reason: `Escolha Inteligente selecionou ${best.name} (${best.tier === 'gratuito' ? 'cota gratuita prioritária' : best.tier}).`,
  };
}
