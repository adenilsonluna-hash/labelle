import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Facebook,
  Instagram,
  Share2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { AiUsageLog, ArtAsset, Campaign, Product, StoreSettings } from '../types';
import { CAMPAIGN_TEMPLATES, buildProductDirectUrl, formatBRL, getEffectivePrice } from '../lib/catalogUtils';
import { apiFetch } from '../lib/apiClient';
import { SafeImage } from './SafeImage';

interface MarketingSuiteViewProps {
  mode: 'campanhas' | 'biblioteca' | 'redes-sociais';
  settings: StoreSettings;
  products: Product[];
  campaigns: Campaign[];
  arts: ArtAsset[];
  metaSocialStatus: { instagramConnected: boolean; facebookConnected: boolean };
  onSaveCampaign: (camp: Omit<Campaign, 'id'>) => Promise<void>;
  onDeleteCampaign: (id: string) => Promise<void>;
  onEditArtInStudio: (art: ArtAsset) => void;
  onDuplicateArt: (art: ArtAsset) => Promise<void>;
  onDeleteArt: (id: string) => Promise<void>;
  onRecordAiUsage: (entry: Omit<AiUsageLog, 'id' | 'createdAt'>) => Promise<void>;
}

export const MarketingSuiteView: React.FC<MarketingSuiteViewProps> = ({
  mode,
  settings,
  products,
  campaigns,
  arts,
  metaSocialStatus,
  onSaveCampaign,
  onDeleteCampaign,
  onEditArtInStudio,
  onDuplicateArt,
  onDeleteArt,
  onRecordAiUsage,
}) => {
  // Campaigns state
  const [theme, setTheme] = useState(CAMPAIGN_TEMPLATES[0].theme);
  const [title, setTitle] = useState(CAMPAIGN_TEMPLATES[0].title);
  const [validUntil, setValidUntil] = useState('');
  const [selectedProdIds, setSelectedProdIds] = useState<string[]>(
    products[0] ? [products[0].id] : []
  );
  const [copyText, setCopyText] = useState('');
  const [igCaption, setIgCaption] = useState('');
  const [waMsg, setWaMsg] = useState('');
  const [generating, setGenerating] = useState(false);

  // Library filter state
  const [libPlatform, setLibPlatform] = useState('Todas');
  const [libProduct, setLibProduct] = useState('Todos');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const baseUrl = typeof window !== 'undefined' ? window.location.origin : '';

  const filteredArts = useMemo(
    () =>
      arts.filter((a) => {
        if (libPlatform !== 'Todas' && a.platform !== libPlatform) return false;
        if (libProduct !== 'Todos' && a.productName !== libProduct) return false;
        return true;
      }),
    [arts, libPlatform, libProduct]
  );

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore
    }
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleGenerateCampaignCopy = async () => {
    setGenerating(true);
    const chosenProducts = products.filter((p) => selectedProdIds.includes(p.id));
    const productListText = chosenProducts
      .map((p) => `${p.name} (${formatBRL(getEffectivePrice(p))}, prazo ${p.productionTime})`)
      .join('; ');

    try {
      const res = await apiFetch('/api/ai/creative-art', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          command: `Crie campanha promocional tema "${theme}" com título "${title}". Produtos: ${productListText || 'Catálogo LA’BELLE'}. Validade: ${validUntil || 'Enquanto durarem as vagas na agenda'}.`,
          style: 'Comemorativo',
          formatLabel: 'Campanha Marketing',
          product: chosenProducts[0]
            ? {
                name: chosenProducts[0].name,
                category: chosenProducts[0].category,
                price: chosenProducts[0].price,
                promoPrice: chosenProducts[0].promoPrice,
                productionTime: chosenProducts[0].productionTime,
                description: chosenProducts[0].description,
              }
            : undefined,
          mode: 'layout',
          policy: {
            freeModeOnly: settings.freeModeOnly,
            allowPaidWithConfirm: false,
            dailyUsageCount: 0,
            dailyLimit: settings.dailyAiLimit,
            monthlyUsageCount: 0,
            monthlyLimit: settings.monthlyAiLimit,
          },
        }),
      });
      const data = (await res.json()) as {
        direction?: {
          headline: string;
          subheadline: string;
          instagramCaption: string;
          whatsappMessage: string;
        };
        providerUsed?: string;
        modelUsed?: string;
        tier?: 'gratuito' | 'premium' | 'local';
      };
      if (res.ok && data.direction) {
        setCopyText(`${data.direction.headline} — ${data.direction.subheadline}`);
        setIgCaption(data.direction.instagramCaption);
        setWaMsg(data.direction.whatsappMessage);
        await onRecordAiUsage({
          provider: data.providerUsed || 'google',
          model: data.modelUsed || 'gemini-4-hydrogen',
          tier: data.tier || 'gratuito',
          taskType: 'Campanha de Marketing',
          estimatedCostUsd: 0,
          status: 'sucesso',
          summary: `${theme} · ${title}`,
        });
      }
    } finally {
      setGenerating(false);
    }
  };

  // --- VIEW 1: CAMPANHAS ---
  if (mode === 'campanhas') {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-editorial text-3xl font-semibold text-ink">
            Campanhas e Marketing
          </h1>
          <p className="text-sm text-ink-secondary">
            Crie campanhas sazonais e promocionais com legendas e mensagens geradas prioritariamente por IA gratuita.
          </p>
        </div>

        {/* 8 Seasonal Templates */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {CAMPAIGN_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => {
                setTheme(tpl.theme);
                setTitle(tpl.title);
                setCopyText(tpl.description);
              }}
              className={`text-left p-3.5 rounded-xl border transition-colors ${
                theme === tpl.theme
                  ? 'bg-surface-soft border-brand'
                  : 'bg-surface border-line hover:border-brand/60'
              }`}
            >
              <p className="text-xs font-semibold text-ink">{tpl.theme}</p>
              <p className="text-[11px] text-ink-secondary line-clamp-2 mt-0.5">{tpl.description}</p>
            </button>
          ))}
        </div>

        {/* Campaign Builder Form */}
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!title.trim() || !copyText.trim()) return;
            await onSaveCampaign({
              title: title.trim(),
              theme,
              copyText: copyText.trim(),
              instagramCaption: igCaption.trim(),
              whatsappMessage: waMsg.trim(),
              validUntil,
              productIds: selectedProdIds,
              providerUsed: 'Gemini 4 Flash (Gratuito)',
              status: 'Ativa',
            });
            setCopyText('');
            setIgCaption('');
            setWaMsg('');
          }}
          className="bg-surface border border-line rounded-2xl p-6 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-editorial text-2xl font-semibold text-ink">
              Nova Campanha
            </h2>
            <button
              type="button"
              disabled={generating}
              onClick={() => void handleGenerateCampaignCopy()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-surface-soft text-brand-ink text-xs font-semibold hover:bg-surface-soft"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {generating ? 'Escrevendo com IA...' : 'Gerar Textos e Legendas com IA Gratuita'}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-ink-secondary mb-1">Título *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-line-strong rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-secondary mb-1">Tema</label>
              <input
                type="text"
                value={theme}
                onChange={(e) => setTheme(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-line-strong rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-secondary mb-1">Validade</label>
              <input
                type="date"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-line-strong rounded-lg"
              />
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-ink-secondary mb-1.5">
              Produtos da Campanha
            </span>
            <div className="flex flex-wrap gap-2">
              {products.map((p) => {
                const selected = selectedProdIds.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() =>
                      setSelectedProdIds((prev) =>
                        selected ? prev.filter((id) => id !== p.id) : [...prev, p.id]
                      )
                    }
                    className={`px-3 py-1.5 rounded-lg text-xs border ${
                      selected
                        ? 'bg-brand text-white border-brand'
                        : 'bg-surface text-ink-secondary border-line-strong'
                    }`}
                  >
                    {p.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-ink-secondary mb-1">Conceito / Texto Principal *</label>
              <textarea
                rows={3}
                required
                value={copyText}
                onChange={(e) => setCopyText(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-line-strong rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-secondary mb-1">Legenda Instagram / Facebook</label>
              <textarea
                rows={3}
                value={igCaption}
                onChange={(e) => setIgCaption(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-line-strong rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-secondary mb-1">Mensagem de Divulgação WhatsApp</label>
              <textarea
                rows={3}
                value={waMsg}
                onChange={(e) => setWaMsg(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-line-strong rounded-lg"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-brand text-white text-xs font-semibold hover:bg-brand-hover"
            >
              Salvar Campanha
            </button>
          </div>
        </form>

        {/* Saved Campaigns */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {campaigns.map((camp) => (
            <div key={camp.id} className="bg-surface border border-line rounded-2xl p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs text-brand-kicker">
                    {camp.theme} · {camp.status}
                    {camp.validUntil ? ` · Até ${camp.validUntil}` : ''}
                  </p>
                  <h3 className="text-base font-semibold text-ink mt-0.5">{camp.title}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => void onDeleteCampaign(camp.id)}
                  aria-label={`Excluir campanha ${camp.title}`}
                  className="p-1.5 text-[#B91C1C] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#3A161D] dark:bg-[#3A161D] rounded-md"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="text-xs text-ink-secondary leading-relaxed">{camp.copyText}</p>
              <div className="flex flex-wrap gap-2 pt-2 border-t border-line-subtle">
                {camp.instagramCaption && (
                  <button
                    type="button"
                    onClick={() => void handleCopy(`ig-${camp.id}`, camp.instagramCaption)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-line-strong text-xs text-brand-ink"
                  >
                    {copiedId === `ig-${camp.id}` ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    Copiar Legenda
                  </button>
                )}
                {camp.whatsappMessage && (
                  <button
                    type="button"
                    onClick={() => void handleCopy(`wa-${camp.id}`, camp.whatsappMessage)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-line-strong text-xs text-brand-ink"
                  >
                    {copiedId === `wa-${camp.id}` ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    Copiar WhatsApp
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // --- VIEW 2: BIBLIOTECA DE ARTES ---
  if (mode === 'biblioteca') {
    const uniqueProducts = Array.from(new Set(arts.map((a) => a.productName).filter(Boolean))) as string[];
    const uniquePlatforms = Array.from(new Set(arts.map((a) => a.platform).filter(Boolean)));

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-editorial text-3xl font-semibold text-ink">
              Biblioteca de Artes
            </h1>
            <p className="text-sm text-ink-secondary">
              {arts.length} artes preservadas com histórico de versões, formato e modelo de IA utilizado.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Filtrar biblioteca por plataforma"
              value={libPlatform}
              onChange={(e) => setLibPlatform(e.target.value)}
              className="px-3 py-2 text-xs bg-surface border border-line-strong rounded-lg"
            >
              <option value="Todas">Todas as plataformas</option>
              {uniquePlatforms.map((pl) => (
                <option key={pl} value={pl}>
                  {pl}
                </option>
              ))}
            </select>
            <select
              aria-label="Filtrar biblioteca por produto"
              value={libProduct}
              onChange={(e) => setLibProduct(e.target.value)}
              className="px-3 py-2 text-xs bg-surface border border-line-strong rounded-lg"
            >
              <option value="Todos">Todos os produtos</option>
              {uniqueProducts.map((pr) => (
                <option key={pr} value={pr}>
                  {pr}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredArts.length === 0 ? (
          <div className="bg-surface border border-line rounded-2xl p-10 text-center space-y-2">
            <p className="font-editorial text-2xl font-semibold text-ink">
              Sua biblioteca está pronta para novas criações
            </p>
            <p className="text-xs text-ink-secondary">
              Crie artes no Estúdio Criativo e clique em &ldquo;Salvar na Biblioteca&rdquo; para organizar seu acervo publicitário aqui.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredArts.map((art) => (
              <article
                key={art.id}
                className="bg-surface border border-line rounded-2xl overflow-hidden flex flex-col"
              >
                <div className="aspect-square bg-surface-soft overflow-hidden">
                  <SafeImage
                    src={art.imageUrl}
                    alt={art.title}
                    fallbackTitle={art.title}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                  <div>
                    <p className="text-[11px] text-brand-kicker">
                      {art.platform} · {art.format} · v{art.version}
                    </p>
                    <h3 className="text-sm font-semibold text-ink mt-0.5 line-clamp-1">
                      {art.title}
                    </h3>
                    <p className="text-[11px] text-ink-muted mt-0.5">{art.aiModel}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-line-subtle">
                    <a
                      href={art.imageUrl}
                      download={`${art.title.slice(0, 28)}.png`}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-line-strong text-xs text-brand-ink hover:bg-surface-alt"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Baixar
                    </a>
                    <button
                      type="button"
                      onClick={() => onEditArtInStudio(art)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-line-strong text-xs text-brand-ink hover:bg-surface-alt"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDuplicateArt(art)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-line-strong text-xs text-brand-ink hover:bg-surface-alt"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      Duplicar
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeleteArt(art.id)}
                      aria-label={`Excluir arte ${art.title}`}
                      className="ml-auto p-1.5 text-[#B91C1C] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#3A161D] dark:bg-[#3A161D] rounded-md"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    );
  }

  // --- VIEW 3: REDES SOCIAIS (Instagram & Facebook) ---
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-editorial text-3xl font-semibold text-ink">
          Central de Redes Sociais
        </h1>
        <p className="text-sm text-ink-secondary">
          Prepare publicações para Instagram e Facebook, baixe imagens, copie legendas/links e compartilhe pelo dispositivo.
        </p>
      </div>

      {/* Meta Official API Status */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-surface border border-line rounded-2xl p-5 flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Instagram className="w-4 h-4 text-brand-kicker" />
              <h2 className="text-sm font-semibold text-ink">Instagram Business (Meta Graph API)</h2>
            </div>
            <p className="text-xs text-ink-secondary">
              {metaSocialStatus.instagramConnected
                ? 'Publicação automática habilitada conforme permissões da conta profissional.'
                : 'Publicação manual facilitada ativa. Conecte INSTAGRAM_ACCESS_TOKEN no servidor para envio direto oficial.'}
            </p>
          </div>
          {settings.instagramUrl && (
            <a
              href={settings.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-line-strong text-xs font-semibold text-brand-ink whitespace-nowrap"
            >
              Abrir App <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>

        <div className="bg-surface border border-line rounded-2xl p-5 flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Facebook className="w-4 h-4 text-brand-kicker" />
              <h2 className="text-sm font-semibold text-ink">Página Facebook (Meta Graph API)</h2>
            </div>
            <p className="text-xs text-ink-secondary">
              {metaSocialStatus.facebookConnected
                ? 'Integração oficial da Página ativa.'
                : 'Publicação manual facilitada ativa. Configure FACEBOOK_PAGE_ID e token oficial quando desejar agendamento.'}
            </p>
          </div>
          {settings.facebookUrl && (
            <a
              href={settings.facebookUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-line-strong text-xs font-semibold text-brand-ink whitespace-nowrap"
            >
              Abrir App <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      </div>

      {/* Ready-to-Publish Product & Art Kit */}
      <div className="bg-surface border border-line rounded-2xl p-6 space-y-4">
        <h2 className="font-editorial text-2xl font-semibold text-ink">
          Publicação Rápida de Produtos do Catálogo
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {products
            .filter((p) => p.active)
            .map((p) => {
              const directLink = buildProductDirectUrl(baseUrl, p);
              const caption = `${p.name} — ${formatBRL(getEffectivePrice(p))}\n${p.description}\nPrazo de produção: ${p.productionTime}\nEncomende pelo Catálogo Digital LA’BELLE: ${directLink}`;

              return (
                <div
                  key={p.id}
                  className="border border-line rounded-xl p-4 flex gap-4 items-start"
                >
                  <div className="w-20 h-20 rounded-xl overflow-hidden border border-line shrink-0">
                    <SafeImage src={p.images?.[0]} alt={p.name} />
                  </div>
                  <div className="flex-1 min-w-0 space-y-2">
                    <p className="text-sm font-semibold text-ink truncate">{p.name}</p>
                    <p className="text-xs text-ink-secondary line-clamp-2">{p.description}</p>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleCopy(`soc-cap-${p.id}`, caption)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-line-strong text-xs text-brand-ink"
                      >
                        {copiedId === `soc-cap-${p.id}` ? (
                          <Check className="w-3 h-3" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        Copiar Legenda
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleCopy(`soc-link-${p.id}`, directLink)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-line-strong text-xs text-brand-ink"
                      >
                        {copiedId === `soc-link-${p.id}` ? (
                          <Check className="w-3 h-3" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        Copiar Link
                      </button>
                      <a
                        href={p.images?.[0]}
                        download={`${p.slug}.jpg`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-line-strong text-xs text-brand-ink"
                      >
                        <Download className="w-3 h-3" />
                        Imagem
                      </a>
                      {typeof navigator !== 'undefined' && 'share' in navigator && (
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.share({
                              title: p.name,
                              text: caption,
                              url: directLink,
                            });
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-brand text-white text-xs font-medium"
                        >
                          <Share2 className="w-3 h-3" />
                          Compartilhar
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
};
