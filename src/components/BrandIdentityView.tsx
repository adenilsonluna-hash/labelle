import React, { useEffect, useState } from 'react';
import {
  Check,
  ExternalLink,
  Eye,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  Category,
  CustomerTestimonial,
  StoreBanner,
  StoreSettings,
} from '../types';
import {
  BRAND_PALETTE_PRESETS,
  OFFICIAL_LABELLE_PALETTE,
  clampLogoScale,
  sanitizeHexColor,
} from '../lib/brandTheme';
import { DEFAULT_STORE_SETTINGS } from '../lib/catalogUtils';
import { apiFetch } from '../lib/apiClient';
import { LaBelleLogo } from './LaBelleLogo';
import { SafeImage } from './SafeImage';

interface BrandIdentityViewProps {
  settings: StoreSettings;
  categories: Category[];
  onPreviewBrand: (draft: Partial<StoreSettings> | null) => void;
  onSaveSettings: (partial: Partial<StoreSettings>) => Promise<void>;
  onOpenPublicCatalog: () => void;
}

export const BrandIdentityView: React.FC<BrandIdentityViewProps> = ({
  settings,
  categories,
  onPreviewBrand,
  onSaveSettings,
  onOpenPublicCatalog,
}) => {
  const [draft, setDraft] = useState<StoreSettings>(() => ({
    ...settings,
    primaryColor: sanitizeHexColor(settings.primaryColor, OFFICIAL_LABELLE_PALETTE.primaryColor),
    secondaryColor: sanitizeHexColor(settings.secondaryColor, OFFICIAL_LABELLE_PALETTE.secondaryColor),
    champagneColor: sanitizeHexColor(settings.champagneColor, OFFICIAL_LABELLE_PALETTE.champagneColor),
    logoScale: clampLogoScale(settings.logoScale),
    promoBanners: settings.promoBanners ?? [],
    testimonials: settings.testimonials ?? [],
  }));

  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState<'logoUrl' | 'coverImageUrl' | null>(null);
  const [feedback, setFeedback] = useState('');
  const [newTestimonial, setNewTestimonial] = useState({
    authorName: '',
    locationOrRole: '',
    quote: '',
    productName: '',
  });
  const [newBanner, setNewBanner] = useState({
    title: '',
    subtitle: '',
    ctaLabel: 'Conhecer Seleção',
    categoryFilter: '',
  });

  // Push live draft preview to root Design System CSS variables while editing, clear on unmount
  useEffect(() => {
    onPreviewBrand({
      primaryColor: draft.primaryColor,
      secondaryColor: draft.secondaryColor,
      champagneColor: draft.champagneColor,
      logoScale: draft.logoScale,
    });
    return () => {
      onPreviewBrand(null);
    };
  }, [
    draft.primaryColor,
    draft.secondaryColor,
    draft.champagneColor,
    draft.logoScale,
    onPreviewBrand,
  ]);

  const handleUploadImage = async (
    e: React.ChangeEvent<HTMLInputElement>,
    field: 'logoUrl' | 'coverImageUrl'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingField(field);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const res = await apiFetch('/api/storage/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dataUrl, prefix: field === 'logoUrl' ? 'logo' : 'capa' }),
      });
      const data = (await res.json()) as { url?: string };
      if (res.ok && data.url) {
        setDraft((prev) => ({ ...prev, [field]: data.url! }));
        setFeedback(
          field === 'logoUrl'
            ? 'Logo carregada na prévia! Clique em "Salvar e Publicar" para aplicar definitivamente.'
            : 'Nova imagem de capa carregada na prévia.'
        );
      }
    } finally {
      setUploadingField(null);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveSettings({
        brandName: draft.brandName.trim() || DEFAULT_STORE_SETTINGS.brandName,
        slogan: draft.slogan.trim() || DEFAULT_STORE_SETTINGS.slogan,
        aboutText: draft.aboutText.trim(),
        logoUrl: draft.logoUrl,
        logoScale: clampLogoScale(draft.logoScale),
        primaryColor: sanitizeHexColor(draft.primaryColor, OFFICIAL_LABELLE_PALETTE.primaryColor),
        secondaryColor: sanitizeHexColor(draft.secondaryColor, OFFICIAL_LABELLE_PALETTE.secondaryColor),
        champagneColor: sanitizeHexColor(draft.champagneColor, OFFICIAL_LABELLE_PALETTE.champagneColor),
        coverImageUrl: draft.coverImageUrl,
        promoBanners: draft.promoBanners ?? [],
        testimonials: draft.testimonials ?? [],
      });
      setFeedback('Identidade visual LA’BELLE salva e publicada na vitrine e no painel.');
      setTimeout(() => setFeedback(''), 3500);
    } finally {
      setSaving(false);
    }
  };

  const handleRestoreDefaults = () => {
    setDraft((prev) => ({
      ...prev,
      brandName: DEFAULT_STORE_SETTINGS.brandName,
      slogan: DEFAULT_STORE_SETTINGS.slogan,
      aboutText: DEFAULT_STORE_SETTINGS.aboutText,
      logoScale: OFFICIAL_LABELLE_PALETTE.logoScale,
      primaryColor: OFFICIAL_LABELLE_PALETTE.primaryColor,
      secondaryColor: OFFICIAL_LABELLE_PALETTE.secondaryColor,
      champagneColor: OFFICIAL_LABELLE_PALETTE.champagneColor,
      coverImageUrl: DEFAULT_STORE_SETTINGS.coverImageUrl,
    }));
    setFeedback('Paleta oficial LA’BELLE (#9874B8 · #E9DDF2 · #D8C2A0) restaurada na prévia. Clique em Salvar para confirmar.');
  };

  const handleAddBanner = () => {
    if (!newBanner.title.trim()) return;
    const item: StoreBanner = {
      id: `banner-${Date.now()}`,
      title: newBanner.title.trim(),
      subtitle: newBanner.subtitle.trim(),
      ctaLabel: newBanner.ctaLabel.trim() || 'Ver Coleção',
      categoryFilter: newBanner.categoryFilter || undefined,
      active: true,
    };
    setDraft((prev) => ({
      ...prev,
      promoBanners: [...(prev.promoBanners ?? []), item],
    }));
    setNewBanner({ title: '', subtitle: '', ctaLabel: 'Conhecer Seleção', categoryFilter: '' });
  };

  const handleAddTestimonial = () => {
    if (!newTestimonial.authorName.trim() || !newTestimonial.quote.trim()) return;
    const item: CustomerTestimonial = {
      id: `test-${Date.now()}`,
      authorName: newTestimonial.authorName.trim(),
      locationOrRole: newTestimonial.locationOrRole.trim() || 'Cliente LA’BELLE',
      quote: newTestimonial.quote.trim(),
      productName: newTestimonial.productName.trim() || undefined,
    };
    setDraft((prev) => ({
      ...prev,
      testimonials: [...(prev.testimonials ?? []), item],
    }));
    setNewTestimonial({ authorName: '', locationOrRole: '', quote: '', productName: '' });
  };

  const activeScalePercent = Math.round(clampLogoScale(draft.logoScale) * 100);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium tracking-wider uppercase text-brand-kicker">
            Design System LA’BELLE
          </p>
          <h1 className="font-editorial text-3xl font-semibold text-ink">
            Identidade da Marca
          </h1>
          <p className="text-sm text-ink-secondary">
            Personalize logo, proporção, cores oficiais, banners de vitrine e depoimentos com prévia instantânea antes de publicar.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRestoreDefaults}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-line-strong bg-surface text-xs font-semibold text-ink-secondary hover:text-ink hover:bg-surface-alt whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restaurar Padrão LA’BELLE
          </button>
          <button
            type="button"
            onClick={onOpenPublicCatalog}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-line-strong bg-surface text-xs font-semibold text-brand-ink hover:bg-surface-alt whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Ver Vitrine
          </button>
        </div>
      </div>

      {feedback && (
        <div className="flex items-center gap-2 text-xs text-brand-ink bg-surface-soft border border-line-strong rounded-xl px-4 py-3">
          <Check className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Brand Identity Form */}
        <form onSubmit={handleSave} className="xl:col-span-7 space-y-6">
          {/* 1. Logo & Proportion */}
          <section className="bg-surface border border-line rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-3 border-b border-line-subtle pb-3">
              <div>
                <h2 className="font-editorial text-2xl font-semibold text-ink">
                  Logomarca Oficial &amp; Proporção
                </h2>
                <p className="text-xs text-ink-secondary">
                  A logo original é sempre mantida proporcional, sem cortes ou distorções.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-surface-alt border border-line">
              <LaBelleLogo
                logoUrl={draft.logoUrl}
                brandName={draft.brandName}
                logoScale={draft.logoScale}
              />
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-line-strong bg-surface text-xs font-semibold text-brand-ink hover:bg-surface-soft cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  {uploadingField === 'logoUrl' ? 'Enviando...' : 'Enviar / Substituir Logo'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    onChange={(e) => void handleUploadImage(e, 'logoUrl')}
                    className="hidden"
                  />
                </label>
                {draft.logoUrl && (
                  <button
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, logoUrl: '' }))}
                    className="px-3 py-2 text-xs text-[#B91C1C] dark:text-[#F87171] hover:underline"
                  >
                    Remover logo enviada
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="logo-scale-slider" className="font-medium text-ink-secondary">
                  Tamanho proporcional da logo
                </label>
                <span className="font-mono tabular-nums text-brand-ink font-semibold">
                  {activeScalePercent}%
                </span>
              </div>
              <input
                id="logo-scale-slider"
                type="range"
                min={75}
                max={145}
                step={5}
                value={activeScalePercent}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, logoScale: Number(e.target.value) / 100 }))
                }
                className="w-full accent-brand cursor-pointer"
              />
              <p className="text-[11px] text-ink-muted">
                Ajusta o tamanho no cabeçalho, tela de acesso, vitrine e rodapé mantendo a proporção original.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
              <div>
                <label htmlFor="brand-name-input" className="block text-xs font-medium text-ink-secondary mb-1">
                  Nome Oficial da Marca
                </label>
                <input
                  id="brand-name-input"
                  type="text"
                  value={draft.brandName}
                  onChange={(e) => setDraft((prev) => ({ ...prev, brandName: e.target.value }))}
                  className="w-full px-3.5 py-2 text-sm border border-line-strong rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="brand-slogan-input" className="block text-xs font-medium text-ink-secondary mb-1">
                  Frase Institucional (Slogan)
                </label>
                <input
                  id="brand-slogan-input"
                  type="text"
                  value={draft.slogan}
                  onChange={(e) => setDraft((prev) => ({ ...prev, slogan: e.target.value }))}
                  className="w-full px-3.5 py-2 text-sm border border-line-strong rounded-lg"
                />
              </div>
              <div className="md:col-span-2">
                <label htmlFor="brand-about-input" className="block text-xs font-medium text-ink-secondary mb-1">
                  Apresentação da Boutique (Hero &amp; Sobre a Marca)
                </label>
                <textarea
                  id="brand-about-input"
                  rows={3}
                  value={draft.aboutText}
                  onChange={(e) => setDraft((prev) => ({ ...prev, aboutText: e.target.value }))}
                  className="w-full px-3.5 py-2 text-sm border border-line-strong rounded-lg"
                />
              </div>
            </div>
          </section>

          {/* 2. Official Palette & Champagne Detail */}
          <section className="bg-surface border border-line rounded-2xl p-6 space-y-4">
            <div>
              <h2 className="font-editorial text-2xl font-semibold text-ink">
                Paleta de Cores &amp; Acabamento Champagne
              </h2>
              <p className="text-xs text-ink-secondary">
                O lilás é a assinatura da marca, o branco traz leveza e o champagne aparece apenas em detalhes sofisticados.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {BRAND_PALETTE_PRESETS.map((preset) => {
                const isSelected =
                  draft.primaryColor?.toUpperCase() === preset.primaryColor.toUpperCase() &&
                  draft.secondaryColor?.toUpperCase() === preset.secondaryColor.toUpperCase();
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        primaryColor: preset.primaryColor,
                        secondaryColor: preset.secondaryColor,
                        champagneColor: preset.champagneColor,
                      }))
                    }
                    className={`p-3 rounded-xl border text-left transition-colors ${
                      isSelected
                        ? 'border-brand bg-surface-soft'
                        : 'border-line bg-surface-alt hover:border-line-strong'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 mb-2">
                      <span
                        className="w-4 h-4 rounded-full border border-black/10"
                        style={{ backgroundColor: preset.primaryColor }}
                      />
                      <span
                        className="w-4 h-4 rounded-full border border-black/10"
                        style={{ backgroundColor: preset.secondaryColor }}
                      />
                      <span
                        className="w-4 h-4 rounded-full border border-black/10"
                        style={{ backgroundColor: preset.champagneColor }}
                      />
                    </div>
                    <p className="text-xs font-semibold text-ink">{preset.name}</p>
                    <p className="text-[11px] text-ink-muted mt-0.5 leading-snug">
                      {preset.description}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
              <div className="space-y-1.5">
                <label htmlFor="color-primary" className="block text-xs font-medium text-ink-secondary">
                  Lilás Principal
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="color-primary"
                    type="color"
                    value={sanitizeHexColor(draft.primaryColor, OFFICIAL_LABELLE_PALETTE.primaryColor)}
                    onChange={(e) => setDraft((prev) => ({ ...prev, primaryColor: e.target.value.toUpperCase() }))}
                    className="w-10 h-9 rounded-lg border border-line-strong cursor-pointer bg-transparent"
                  />
                  <input
                    type="text"
                    value={draft.primaryColor || OFFICIAL_LABELLE_PALETTE.primaryColor}
                    onChange={(e) => setDraft((prev) => ({ ...prev, primaryColor: e.target.value }))}
                    className="w-full px-2.5 py-2 text-xs font-mono border border-line-strong rounded-lg"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="color-secondary" className="block text-xs font-medium text-ink-secondary">
                  Lavanda Suave
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="color-secondary"
                    type="color"
                    value={sanitizeHexColor(draft.secondaryColor, OFFICIAL_LABELLE_PALETTE.secondaryColor)}
                    onChange={(e) => setDraft((prev) => ({ ...prev, secondaryColor: e.target.value.toUpperCase() }))}
                    className="w-10 h-9 rounded-lg border border-line-strong cursor-pointer bg-transparent"
                  />
                  <input
                    type="text"
                    value={draft.secondaryColor || OFFICIAL_LABELLE_PALETTE.secondaryColor}
                    onChange={(e) => setDraft((prev) => ({ ...prev, secondaryColor: e.target.value }))}
                    className="w-full px-2.5 py-2 text-xs font-mono border border-line-strong rounded-lg"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="color-champagne" className="block text-xs font-medium text-ink-secondary">
                  Detalhe Champagne
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="color-champagne"
                    type="color"
                    value={sanitizeHexColor(draft.champagneColor, OFFICIAL_LABELLE_PALETTE.champagneColor)}
                    onChange={(e) => setDraft((prev) => ({ ...prev, champagneColor: e.target.value.toUpperCase() }))}
                    className="w-10 h-9 rounded-lg border border-line-strong cursor-pointer bg-transparent"
                  />
                  <input
                    type="text"
                    value={draft.champagneColor || OFFICIAL_LABELLE_PALETTE.champagneColor}
                    onChange={(e) => setDraft((prev) => ({ ...prev, champagneColor: e.target.value }))}
                    className="w-full px-2.5 py-2 text-xs font-mono border border-line-strong rounded-lg"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* 3. Cover Image & Promotional Banners */}
          <section className="bg-surface border border-line rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-editorial text-2xl font-semibold text-ink">
                  Capa Principal &amp; Banners de Campanha
                </h2>
                <p className="text-xs text-ink-secondary">
                  A fotografia principal valoriza os detalhes artesanais na abertura da vitrine.
                </p>
              </div>
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-line-strong bg-surface-alt text-xs font-semibold text-brand-ink hover:bg-surface-soft cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                {uploadingField === 'coverImageUrl' ? 'Enviando...' : 'Trocar Foto de Capa'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => void handleUploadImage(e, 'coverImageUrl')}
                  className="hidden"
                />
              </label>
            </div>

            <div className="space-y-2.5">
              {(draft.promoBanners ?? []).map((banner) => (
                <div
                  key={banner.id}
                  className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-surface-alt border border-line text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-ink truncate">{banner.title}</p>
                    <p className="text-ink-secondary truncate">{banner.subtitle}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          promoBanners: (prev.promoBanners ?? []).map((b) =>
                            b.id === banner.id ? { ...b, active: !b.active } : b
                          ),
                        }))
                      }
                      className={`px-2.5 py-1 rounded-md border text-[11px] font-medium ${
                        banner.active
                          ? 'border-brand bg-surface-soft text-brand-ink'
                          : 'border-line text-ink-muted'
                      }`}
                    >
                      {banner.active ? 'Ativo' : 'Pausado'}
                    </button>
                    <button
                      type="button"
                      aria-label={`Remover banner ${banner.title}`}
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          promoBanners: (prev.promoBanners ?? []).filter((b) => b.id !== banner.id),
                        }))
                      }
                      className="p-1.5 text-ink-muted hover:text-[#B91C1C] dark:hover:text-[#F87171]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-line-subtle">
              <input
                type="text"
                value={newBanner.title}
                onChange={(e) => setNewBanner((prev) => ({ ...prev, title: e.target.value }))}
                placeholder="Título do banner (ex.: Especial Dia das Mães)"
                className="px-3 py-2 text-xs border border-line-strong rounded-lg"
              />
              <select
                value={newBanner.categoryFilter}
                onChange={(e) => setNewBanner((prev) => ({ ...prev, categoryFilter: e.target.value }))}
                className="px-3 py-2 text-xs border border-line-strong rounded-lg"
              >
                <option value="">Direcionar para toda a vitrine</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.name}>
                    Filtrar: {c.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={newBanner.subtitle}
                onChange={(e) => setNewBanner((prev) => ({ ...prev, subtitle: e.target.value }))}
                placeholder="Subtítulo delicado da campanha..."
                className="sm:col-span-2 px-3 py-2 text-xs border border-line-strong rounded-lg"
              />
              <button
                type="button"
                onClick={handleAddBanner}
                className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-line-strong bg-surface-alt text-xs font-semibold text-brand-ink hover:bg-surface-soft"
              >
                <Plus className="w-3.5 h-3.5" />
                Adicionar Banner à Vitrine
              </button>
            </div>
          </section>

          {/* 4. Customer Testimonials (only rendered when registered) */}
          <section className="bg-surface border border-line rounded-2xl p-6 space-y-4">
            <div>
              <h2 className="font-editorial text-2xl font-semibold text-ink">
                Depoimentos de Clientes
              </h2>
              <p className="text-xs text-ink-secondary">
                A seção de depoimentos só aparece na vitrine pública quando houver relatos cadastrados aqui.
              </p>
            </div>

            <div className="space-y-2.5">
              {(draft.testimonials ?? []).map((t) => (
                <div
                  key={t.id}
                  className="p-3.5 rounded-xl bg-surface-alt border border-line text-xs flex items-start justify-between gap-3"
                >
                  <div className="space-y-1">
                    <p className="text-ink leading-relaxed">“{t.quote}”</p>
                    <p className="text-[11px] text-ink-muted">
                      <strong className="text-ink-secondary">{t.authorName}</strong> · {t.locationOrRole}
                      {t.productName ? ` · ${t.productName}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Remover depoimento de ${t.authorName}`}
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        testimonials: (prev.testimonials ?? []).filter((item) => item.id !== t.id),
                      }))
                    }
                    className="p-1.5 text-ink-muted hover:text-[#B91C1C] dark:hover:text-[#F87171] shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-line-subtle">
              <input
                type="text"
                value={newTestimonial.authorName}
                onChange={(e) => setNewTestimonial((prev) => ({ ...prev, authorName: e.target.value }))}
                placeholder="Nome da cliente"
                className="px-3 py-2 text-xs border border-line-strong rounded-lg"
              />
              <input
                type="text"
                value={newTestimonial.locationOrRole}
                onChange={(e) => setNewTestimonial((prev) => ({ ...prev, locationOrRole: e.target.value }))}
                placeholder="Cidade ou relação (ex.: Mãe da Sofia · SP)"
                className="px-3 py-2 text-xs border border-line-strong rounded-lg"
              />
              <textarea
                rows={2}
                value={newTestimonial.quote}
                onChange={(e) => setNewTestimonial((prev) => ({ ...prev, quote: e.target.value }))}
                placeholder="Depoimento real sobre o produto recebido..."
                className="sm:col-span-2 px-3 py-2 text-xs border border-line-strong rounded-lg"
              />
              <button
                type="button"
                onClick={handleAddTestimonial}
                className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-line-strong bg-surface-alt text-xs font-semibold text-brand-ink hover:bg-surface-soft"
              >
                <Plus className="w-3.5 h-3.5" />
                Cadastrar Depoimento
              </button>
            </div>
          </section>

          <div className="flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={handleRestoreDefaults}
              className="px-4 py-2.5 rounded-xl border border-line-strong bg-surface text-xs font-semibold text-ink-secondary hover:text-ink"
            >
              Restaurar Padrão
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-brand text-white text-xs font-semibold hover:bg-brand-hover disabled:opacity-60 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {saving ? 'Publicando...' : 'Salvar e Publicar Identidade'}
            </button>
          </div>
        </form>

        {/* Right: Sticky Live Boutique Preview */}
        <aside className="xl:col-span-5 xl:sticky xl:top-20 bg-surface border border-line rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-line-subtle bg-surface-alt flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-xs font-semibold text-ink">
              <Eye className="w-4 h-4 text-brand-kicker" />
              Prévia ao Vivo da Boutique
            </span>
            <span className="text-[11px] font-mono text-ink-muted">Antes de publicar</span>
          </div>

          <div className="p-5 space-y-5 bg-canvas">
            {/* Mini Header Preview — Clean Icon-Only */}
            <div className="rounded-xl border border-line bg-surface px-4 py-3 flex items-center justify-between gap-2">
              <LaBelleLogo
                logoUrl={draft.logoUrl}
                brandName={draft.brandName}
                logoScale={draft.logoScale}
                compact
              />
              <div className="flex items-center gap-1.5">
                <span className="w-6 h-6 rounded-md border border-line-strong bg-surface-alt inline-block" />
                <span className="w-6 h-6 rounded-md border border-line-strong bg-surface-alt inline-block" />
                <span className="w-6 h-6 rounded-md bg-brand inline-block" />
              </div>
            </div>

            {/* Mini Wide Rectangular Hero Banner Preview */}
            <div className="relative rounded-xl border border-line bg-surface overflow-hidden">
              <div className="aspect-[16/9] overflow-hidden bg-surface-alt relative">
                <SafeImage
                  src={draft.coverImageUrl}
                  alt="Prévia do banner principal"
                  fallbackTitle="Banner Boutique LA’BELLE"
                  className="w-full h-full object-cover object-right"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#FFFFFF]/95 via-[#F5EFF9]/78 to-transparent dark:from-[#110D17]/95 dark:via-[#191324]/80 dark:to-transparent" />
                <div className="absolute inset-2 rounded-lg border border-champagne/45 pointer-events-none" />
                <div className="absolute inset-y-0 left-0 w-[68%] p-4 flex flex-col justify-center space-y-1.5">
                  <div className="flex items-center gap-1.5">
                    <span className="w-4 h-[1.5px] bg-champagne" />
                    <span className="text-[9px] tracking-[0.16em] uppercase font-medium text-brand-kicker truncate">
                      {draft.brandName}
                    </span>
                  </div>
                  <p className="font-editorial text-lg font-semibold text-ink leading-tight line-clamp-2">
                    {draft.slogan}
                  </p>
                  <div className="pt-1 flex items-center gap-1.5">
                    <span className="px-2.5 py-1 rounded-md bg-brand text-white text-[10px] font-semibold">
                      Vitrine
                    </span>
                    <span className="px-2.5 py-1 rounded-md border border-champagne bg-surface/85 text-brand-ink text-[10px] font-medium">
                      WhatsApp
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Palette Swatches Summary */}
            <div className="rounded-xl border border-line bg-surface p-4 space-y-2.5">
              <p className="text-[11px] font-medium text-ink-muted">
                Assinatura cromática ativa
              </p>
              <div className="grid grid-cols-4 gap-2 text-[10px] font-mono">
                <div className="space-y-1 text-center">
                  <div
                    className="h-7 rounded-md border border-black/10"
                    style={{ backgroundColor: draft.primaryColor || '#9874B8' }}
                  />
                  <span className="text-ink-muted block truncate">
                    {draft.primaryColor || '#9874B8'}
                  </span>
                </div>
                <div className="space-y-1 text-center">
                  <div
                    className="h-7 rounded-md border border-black/10"
                    style={{ backgroundColor: draft.secondaryColor || '#E9DDF2' }}
                  />
                  <span className="text-ink-muted block truncate">
                    {draft.secondaryColor || '#E9DDF2'}
                  </span>
                </div>
                <div className="space-y-1 text-center">
                  <div
                    className="h-7 rounded-md border border-black/10"
                    style={{ backgroundColor: draft.champagneColor || '#D8C2A0' }}
                  />
                  <span className="text-ink-muted block truncate">
                    {draft.champagneColor || '#D8C2A0'}
                  </span>
                </div>
                <div className="space-y-1 text-center">
                  <div className="h-7 rounded-md border border-line bg-surface" />
                  <span className="text-ink-muted block truncate">Superfície</span>
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
