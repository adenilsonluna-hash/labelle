import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Facebook,
  Heart,
  Instagram,
  Lock,
  MessageCircle,
  Search,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import type { Category, Product, StoreSettings } from '../types';
import {
  BOUTIQUE_OCCASIONS,
  buildProductDirectUrl,
  buildWhatsAppOrderLink,
  filterProducts,
  formatBRL,
  getEffectivePrice,
  isOnPromotion,
} from '../lib/catalogUtils';
import {
  PERSONALIZATION_FINISHES,
  PERSONALIZATION_TONES,
  addProductToBag,
  calculateBagSummary,
  formatPersonalizationSummary,
  hasPersonalizationDetails,
  updateBagQuantity,
  type OrderBagItem,
  type ProductPersonalization,
} from '../lib/orderBag';
import type { ThemeMode } from '../lib/theme';
import { LaBelleLogo } from './LaBelleLogo';
import { SafeImage } from './SafeImage';
import { ThemeToggleButton } from './ThemeToggleButton';
import { OrderBagDrawer } from './OrderBagDrawer';

interface PublicCatalogProps {
  settings: StoreSettings;
  categories: Category[];
  products: Product[];
  selectedProductSlug: string | null;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onSelectProduct: (slug: string | null) => void;
  onOpenAdmin: () => void;
}

type DiscoveryLens =
  | 'todos'
  | 'destaques'
  | 'lancamentos'
  | 'mais-procurados'
  | 'presentes'
  | 'ofertas'
  | 'favoritos';

const DEFAULT_PERSONALIZATION: ProductPersonalization = {
  customName: '',
  finish: 'Dourado',
  fabricTone: 'Lilás Lavanda',
  note: '',
};

const FAVORITES_KEY = 'labelle_catalog_favorites';
const BAG_KEY = 'labelle_order_bag';

export const PublicCatalog: React.FC<PublicCatalogProps> = ({
  settings,
  categories,
  products,
  selectedProductSlug,
  theme,
  onToggleTheme,
  onSelectProduct,
  onOpenAdmin,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('Todas');
  const [selectedOccasion, setSelectedOccasion] = useState<string>('Todas as ocasiões');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<DiscoveryLens>('todos');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [addedFeedbackId, setAddedFeedbackId] = useState<string | null>(null);

  // Favorites & Multi-Item Order Bag (persisted in localStorage)
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(FAVORITES_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const [bagItems, setBagItems] = useState<OrderBagItem[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(BAG_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [bagOpen, setBagOpen] = useState(false);

  // Live Personalization Simulator & Variation selection on PDP
  const [personalizeOpen, setPersonalizeOpen] = useState(true);
  const [personalization, setPersonalization] = useState<ProductPersonalization>(DEFAULT_PERSONALIZATION);
  const [selectedVariation, setSelectedVariation] = useState<string>('');

  useEffect(() => {
    try {
      window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(favoriteIds));
    } catch {
      // ignore storage quota errors
    }
  }, [favoriteIds]);

  useEffect(() => {
    try {
      window.localStorage.setItem(BAG_KEY, JSON.stringify(bagItems));
    } catch {
      // ignore storage quota errors
    }
  }, [bagItems]);

  const selectedProduct = useMemo(() => {
    if (!selectedProductSlug) return null;
    return (
      products.find((p) => p.active && (p.slug === selectedProductSlug || p.id === selectedProductSlug)) ??
      null
    );
  }, [products, selectedProductSlug]);

  // Reset personalization & variation when switching products
  useEffect(() => {
    setPersonalization(DEFAULT_PERSONALIZATION);
    setPersonalizeOpen(true);
    setSelectedVariation(selectedProduct?.variations?.[0] ?? '');
  }, [selectedProductSlug, selectedProduct?.id]);

  const baseUrl = typeof window !== 'undefined' ? window.location.origin : '';
  const bagSummary = useMemo(() => calculateBagSummary(bagItems), [bagItems]);

  const toggleFavorite = (productId: string) => {
    setFavoriteIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
  };

  const handleAddToBag = (product: Product, customPers?: ProductPersonalization) => {
    setBagItems((prev) => addProductToBag(prev, product, 1, customPers));
    setAddedFeedbackId(product.id);
    setTimeout(() => setAddedFeedbackId(null), 1600);
  };

  const activeCategories = useMemo(
    () => categories.filter((c) => c.active).sort((a, b) => a.order - b.order),
    [categories]
  );

  const registeredTestimonials = useMemo(
    () => (settings.testimonials ?? []).filter((t) => t.authorName.trim() && t.quote.trim()),
    [settings.testimonials]
  );

  const activeProducts = useMemo(() => {
    const base = filterProducts(products, {
      onlyActive: true,
      category: selectedCategory,
      occasion: selectedOccasion,
      search: searchQuery,
      onlyPromo: filterMode === 'ofertas',
      onlyLaunches: filterMode === 'lancamentos',
      onlyFeatured: filterMode === 'destaques',
      onlyMostWanted: filterMode === 'mais-procurados',
      onlyGifts: filterMode === 'presentes',
    });
    if (filterMode === 'favoritos') {
      return base.filter((p) => favoriteIds.includes(p.id));
    }
    return base;
  }, [products, selectedCategory, selectedOccasion, searchQuery, filterMode, favoriteIds]);

  const directWhatsAppUrl = useMemo(() => {
    const digits = settings.whatsappNumber.replace(/\D/g, '') || '5511999999999';
    return `https://wa.me/${digits}?text=${encodeURIComponent(
      `Olá, ${settings.brandName}! Vim pela Vitrine Digital e gostaria de fazer uma encomenda personalizada.`
    )}`;
  }, [settings]);

  const handleCopyProductLink = async (product: Product) => {
    const url = buildProductDirectUrl(baseUrl, product);
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // ignore clipboard restriction
    }
    setCopiedId(product.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // --- Individual Product Detail Page (PDP) with Variations & Live Personalization Simulator ---
  if (selectedProduct) {
    const baseOrderData = buildWhatsAppOrderLink({
      whatsappNumber: settings.whatsappNumber,
      product: selectedProduct,
      baseUrl,
    });

    const effectivePersonalization: ProductPersonalization = {
      ...personalization,
      note: [
        selectedVariation ? `Variação: ${selectedVariation}` : '',
        personalization.note.trim(),
      ]
        .filter(Boolean)
        .join(' · '),
    };

    const hasCustom = hasPersonalizationDetails(effectivePersonalization);
    const digits = settings.whatsappNumber.replace(/\D/g, '') || '5511999999999';
    const orderUrl =
      hasCustom || selectedVariation
        ? `https://wa.me/${digits}?text=${encodeURIComponent(
            `${baseOrderData.message}${
              selectedVariation ? `\nVariação escolhida: ${selectedVariation}` : ''
            }${
              hasPersonalizationDetails(personalization)
                ? `\n\nPersonalização simulada no catálogo:\n${formatPersonalizationSummary(
                    personalization
                  )}`
                : ''
            }`
          )}`
        : baseOrderData.url;

    const hasPromo = isOnPromotion(selectedProduct);
    const effective = getEffectivePrice(selectedProduct);
    const selectedToneObj =
      PERSONALIZATION_TONES.find((t) => t.id === personalization.fabricTone) ?? PERSONALIZATION_TONES[0];
    const selectedFinishObj =
      PERSONALIZATION_FINISHES.find((f) => f.id === personalization.finish) ?? PERSONALIZATION_FINISHES[0];
    const isFav = favoriteIds.includes(selectedProduct.id);
    const productVariations = selectedProduct.variations?.filter((v) => v.trim()) ?? [];

    return (
      <div className="min-h-screen bg-canvas text-ink flex flex-col">
        <header className="sticky top-0 z-30 bg-surface/95 backdrop-blur-md border-b border-line">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => onSelectProduct(null)}
              aria-label="Voltar à vitrine"
              title="Voltar à vitrine"
              className="p-2 rounded-lg border border-line-strong bg-surface text-brand-ink hover:border-champagne hover:bg-surface-alt transition-colors shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <LaBelleLogo
              logoUrl={settings.logoUrl}
              brandName={settings.brandName}
              logoScale={settings.logoScale}
              compact
            />
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setBagOpen(true)}
                aria-label={`Abrir sacola de encomenda (${bagSummary.totalItems} itens)`}
                title="Sacola de encomenda"
                className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border border-line-strong bg-surface text-xs font-semibold text-ink hover:border-champagne transition-colors whitespace-nowrap shrink-0"
              >
                <ShoppingBag className="w-4 h-4 text-brand-kicker" />
                <span className="font-mono tabular-nums">{bagSummary.totalItems}</span>
              </button>
              <ThemeToggleButton theme={theme} onToggle={onToggleTheme} />
              <button
                type="button"
                onClick={onOpenAdmin}
                aria-label="Acessar Painel Administrativo"
                title="Painel Administrativo"
                className="p-2 rounded-lg border border-line-strong bg-surface text-ink-secondary hover:text-brand-ink hover:border-champagne transition-colors shrink-0"
              >
                <Lock className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-10 animate-boutique-rise">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-7 space-y-4 lg:sticky lg:top-24">
              <div className="relative aspect-[4/3] bg-surface border border-line rounded-2xl overflow-hidden shadow-xs">
                <SafeImage
                  src={selectedProduct.images?.[0]}
                  alt={selectedProduct.name}
                  fallbackTitle={selectedProduct.name}
                  className="w-full h-full object-cover"
                />

                {/* Live Monogram / Personalization Embossed Preview Overlay */}
                {(personalizeOpen || hasPersonalizationDetails(personalization)) && (
                  <div
                    data-testid="live-personalization-preview"
                    className="absolute inset-x-4 bottom-4 sm:inset-x-6 sm:bottom-6 rounded-xl p-4 backdrop-blur-md border transition-all duration-200 flex items-center justify-between gap-4"
                    style={{
                      backgroundColor:
                        selectedToneObj.id === 'Branco Pérola'
                          ? 'rgba(255, 255, 255, 0.93)'
                          : selectedToneObj.id === 'Ametista Noite'
                          ? 'rgba(25, 19, 36, 0.91)'
                          : selectedToneObj.id === 'Rosa Quartzo'
                          ? 'rgba(130, 74, 102, 0.90)'
                          : 'rgba(117, 79, 152, 0.90)',
                      borderColor: selectedToneObj.border,
                    }}
                  >
                    <div className="min-w-0">
                      <p
                        className="text-[11px] font-medium tracking-wider opacity-90"
                        style={{
                          color:
                            selectedToneObj.id === 'Branco Pérola'
                              ? '#5E427A'
                              : selectedFinishObj.textColor,
                        }}
                      >
                        Prévia da Personalização · {personalization.finish} · {personalization.fabricTone}
                        {selectedVariation ? ` · ${selectedVariation}` : ''}
                      </p>
                      <p
                        className="font-editorial text-2xl sm:text-3xl font-semibold tracking-wide truncate mt-0.5"
                        style={{
                          color:
                            selectedToneObj.id === 'Branco Pérola'
                              ? '#39343D'
                              : selectedFinishObj.swatch,
                        }}
                      >
                        {personalization.customName.trim() || 'Seu Nome ou Monograma'}
                      </p>
                    </div>
                    <div
                      className="w-10 h-10 rounded-full border-2 shrink-0 flex items-center justify-center font-editorial text-base font-bold"
                      style={{
                        borderColor: selectedFinishObj.swatch,
                        color:
                          selectedToneObj.id === 'Branco Pérola'
                            ? '#39343D'
                            : selectedFinishObj.swatch,
                      }}
                    >
                      {(personalization.customName.trim() || 'LB')
                        .split(/\s+/)
                        .map((w) => w[0])
                        .join('')
                        .slice(0, 2)
                        .toUpperCase()}
                    </div>
                  </div>
                )}
              </div>

              {selectedProduct.images && selectedProduct.images.length > 1 && (
                <div className="grid grid-cols-4 gap-3">
                  {selectedProduct.images.slice(1, 5).map((img, idx) => (
                    <div
                      key={idx}
                      className="aspect-[4/3] bg-surface border border-line rounded-xl overflow-hidden"
                    >
                      <SafeImage
                        src={img}
                        alt={`${selectedProduct.name} foto ${idx + 2}`}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-5 bg-surface border border-line rounded-2xl p-6 sm:p-7 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-brand-kicker tracking-wide">
                    {selectedProduct.category}
                    {selectedProduct.occasion ? ` · ${selectedProduct.occasion}` : ''}
                    {selectedProduct.isLaunch ? ' · Lançamento' : ''}
                    {hasPromo ? ' · Oferta Especial' : ''}
                  </p>
                  <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-ink leading-tight">
                    {selectedProduct.name}
                  </h1>
                </div>
                <button
                  type="button"
                  onClick={() => toggleFavorite(selectedProduct.id)}
                  aria-label={isFav ? 'Remover dos favoritos' : 'Salvar nos favoritos'}
                  className="p-2.5 rounded-xl border border-line hover:border-champagne hover:bg-surface-alt shrink-0 transition-colors"
                >
                  <Heart
                    className={`w-4 h-4 ${
                      isFav ? 'fill-[#E11D48] text-[#E11D48]' : 'text-ink-muted'
                    }`}
                  />
                </button>
              </div>

              <div className="champagne-divider" />

              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="flex items-baseline gap-3">
                  <span className="font-mono tabular-nums text-3xl font-semibold text-brand-ink">
                    {formatBRL(effective)}
                  </span>
                  {hasPromo && (
                    <span className="font-mono tabular-nums text-base text-ink-muted line-through">
                      {formatBRL(selectedProduct.price)}
                    </span>
                  )}
                </div>
                <span className="text-xs font-mono tabular-nums text-[#15803D] dark:text-[#6EE7B7]">
                  {formatBRL(Math.round(effective * 95) / 100)} no Pix (5% OFF)
                </span>
              </div>

              <p className="text-sm text-ink-secondary leading-relaxed">{selectedProduct.description}</p>

              {/* Variations Selector — rendered strictly when registered */}
              {productVariations.length > 0 && (
                <div className="space-y-2 border-t border-line-subtle pt-4" data-testid="pdp-variations">
                  <span className="block text-xs font-semibold text-ink">
                    Variações disponíveis
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {productVariations.map((variation) => {
                      const active = selectedVariation === variation;
                      return (
                        <button
                          key={variation}
                          type="button"
                          onClick={() => setSelectedVariation(variation)}
                          aria-pressed={active}
                          className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                            active
                              ? 'border-brand bg-surface-soft text-brand-ink font-semibold'
                              : 'border-line bg-surface text-ink-secondary hover:border-champagne'
                          }`}
                        >
                          {variation}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="space-y-2 text-sm text-ink-secondary border-t border-line-subtle pt-4">
                {(selectedProduct.productionTime || settings.defaultProductionTime) && (
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-brand-kicker shrink-0" />
                    <span>
                      Prazo de produção:{' '}
                      <strong className="font-medium text-ink">
                        {selectedProduct.productionTime || settings.defaultProductionTime}
                      </strong>
                    </span>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <ShoppingBag className="w-4 h-4 text-brand-kicker shrink-0" />
                  <span>
                    Disponibilidade:{' '}
                    <strong className="font-medium text-ink">
                      {selectedProduct.available ? 'Disponível sob encomenda' : 'Indisponível no momento'}
                    </strong>
                  </span>
                </div>
                {selectedProduct.additionalInfo && (
                  <p className="text-xs text-ink-secondary bg-surface-alt border border-line rounded-xl p-3.5 leading-relaxed">
                    {selectedProduct.additionalInfo}
                  </p>
                )}
              </div>

              {/* Interactive Live Personalization Simulator */}
              <div className="border border-line-strong rounded-xl bg-surface-alt p-4 space-y-3">
                <button
                  type="button"
                  onClick={() => setPersonalizeOpen((v) => !v)}
                  aria-expanded={personalizeOpen}
                  className="w-full flex items-center justify-between gap-2 text-left"
                >
                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-brand-ink">
                    <Sparkles className="w-4 h-4 text-brand-kicker" />
                    Personalizar antes de encomendar (Prévia ao Vivo)
                  </span>
                  <span className="text-xs text-ink-muted">
                    {personalizeOpen ? 'Ocultar' : 'Simular'}
                  </span>
                </button>

                {personalizeOpen && (
                  <div className="space-y-3 pt-2 border-t border-line">
                    <div>
                      <label htmlFor="pdp-custom-name" className="block text-xs font-medium text-ink-secondary mb-1">
                        Nome ou Monograma na peça
                      </label>
                      <input
                        id="pdp-custom-name"
                        type="text"
                        maxLength={32}
                        value={personalization.customName}
                        onChange={(e) =>
                          setPersonalization((prev) => ({ ...prev, customName: e.target.value }))
                        }
                        placeholder="Ex.: Maria Clara ou M.C."
                        className="w-full px-3 py-2 text-xs rounded-lg border border-line-strong"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <span className="block text-xs font-medium text-ink-secondary">
                        Acabamento do detalhe
                      </span>
                      <div className="grid grid-cols-4 gap-1.5">
                        {PERSONALIZATION_FINISHES.map((fin) => (
                          <button
                            key={fin.id}
                            type="button"
                            onClick={() =>
                              setPersonalization((prev) => ({ ...prev, finish: fin.id }))
                            }
                            className={`px-2 py-1.5 rounded-lg border text-[11px] font-medium flex items-center justify-center gap-1.5 transition-colors ${
                              personalization.finish === fin.id
                                ? 'border-brand bg-surface-soft text-brand-ink font-semibold'
                                : 'border-line bg-surface text-ink-secondary hover:border-line-strong'
                            }`}
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/15"
                              style={{ backgroundColor: fin.swatch }}
                              aria-hidden="true"
                            />
                            {fin.id}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="block text-xs font-medium text-ink-secondary">
                        Paleta da peça
                      </span>
                      <div className="grid grid-cols-2 gap-1.5">
                        {PERSONALIZATION_TONES.map((tone) => (
                          <button
                            key={tone.id}
                            type="button"
                            onClick={() =>
                              setPersonalization((prev) => ({ ...prev, fabricTone: tone.id }))
                            }
                            className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-medium flex items-center gap-2 transition-colors ${
                              personalization.fabricTone === tone.id
                                ? 'border-brand bg-surface-soft text-brand-ink font-semibold'
                                : 'border-line bg-surface text-ink-secondary hover:border-line-strong'
                            }`}
                          >
                            <span
                              className="w-3 h-3 rounded-full shrink-0 border border-black/15"
                              style={{ backgroundColor: tone.bg }}
                              aria-hidden="true"
                            />
                            <span className="truncate">{tone.id}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label htmlFor="pdp-custom-note" className="block text-xs font-medium text-ink-secondary mb-1">
                        Observação extra (tema, data, miolo...)
                      </label>
                      <input
                        id="pdp-custom-note"
                        type="text"
                        maxLength={140}
                        value={personalization.note}
                        onChange={(e) =>
                          setPersonalization((prev) => ({ ...prev, note: e.target.value }))
                        }
                        placeholder="Ex.: Miolo permanente com flores lilás"
                        className="w-full px-3 py-2 text-xs rounded-lg border border-line-strong"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-2.5 pt-1">
                <a
                  href={orderUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl bg-brand text-white text-sm font-semibold hover:bg-brand-hover transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4" />
                  QUERO ENCOMENDAR
                </a>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      handleAddToBag(selectedProduct, hasCustom ? effectivePersonalization : undefined);
                      setBagOpen(true);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-line-strong bg-surface text-xs font-semibold text-brand-ink hover:border-champagne hover:bg-surface-alt transition-colors whitespace-nowrap"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    {addedFeedbackId === selectedProduct.id ? 'Adicionado!' : 'Adicionar à Sacola'}
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleCopyProductLink(selectedProduct)}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-line bg-surface text-xs font-medium text-ink-secondary hover:bg-surface-alt transition-colors whitespace-nowrap"
                  >
                    {copiedId === selectedProduct.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                        Link copiado
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copiar link
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </main>

        <OrderBagDrawer
          open={bagOpen}
          items={bagItems}
          settings={settings}
          baseUrl={baseUrl}
          onClose={() => setBagOpen(false)}
          onUpdateQuantity={(key, delta) => setBagItems((prev) => updateBagQuantity(prev, key, delta))}
          onClearBag={() => setBagItems([])}
        />
      </div>
    );
  }

  // --- Main Boutique Digital Storefront ---
  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      {/* Ultra-Clean Minimal Boutique Header — Logo + Discreet Icon Controls Only */}
      <header className="sticky top-0 z-30 bg-surface/95 backdrop-blur-md border-b border-line">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <a
            href="#inicio"
            className="inline-flex items-center whitespace-nowrap shrink-0"
            aria-label={settings.brandName}
          >
            <LaBelleLogo
              logoUrl={settings.logoUrl}
              brandName={settings.brandName}
              logoScale={settings.logoScale}
              compact
            />
          </a>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setBagOpen(true)}
              aria-label={`Abrir sacola de encomenda (${bagSummary.totalItems} itens)`}
              title="Sacola de encomenda"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-line-strong bg-surface text-xs font-semibold text-brand-ink hover:border-champagne transition-colors whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="w-4 h-4 text-brand-kicker" />
              <span className="font-mono tabular-nums">{bagSummary.totalItems}</span>
            </button>
            <ThemeToggleButton theme={theme} onToggle={onToggleTheme} />
            <button
              type="button"
              onClick={onOpenAdmin}
              aria-label="Acessar Painel Administrativo"
              title="Painel Administrativo"
              className="p-2 rounded-lg border border-line-strong bg-surface text-ink-secondary hover:text-brand-ink hover:border-champagne transition-colors shrink-0"
            >
              <Lock className="w-4 h-4" />
            </button>
            <a
              href={directWhatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Atendimento pelo WhatsApp"
              title="Atendimento pelo WhatsApp"
              className="p-2 rounded-lg bg-brand text-white hover:bg-brand-hover transition-colors shrink-0"
            >
              <MessageCircle className="w-4 h-4" />
            </a>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Clean Panoramic Rectangular Boutique Panel — Pure Visual, Zero Text Clutter */}
        <section id="inicio" aria-label="Painel Principal" className="bg-canvas pt-3 pb-2 sm:pt-4 sm:pb-3">
          <h1 className="sr-only">{settings.brandName} — {settings.slogan}</h1>
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <div className="relative h-[160px] sm:h-[210px] lg:h-[260px] rounded-2xl overflow-hidden border border-line bg-surface-soft shadow-xs">
              <SafeImage
                src={settings.coverImageUrl}
                alt={`Banner Boutique ${settings.brandName}`}
                fallbackTitle="LA’BELLE Ateliê"
                className="w-full h-full object-cover object-center animate-hero-drift"
              />
              {/* Subtle Champagne Inner Hairline Frame */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-2.5 sm:inset-3 rounded-xl border border-champagne/45"
              />
            </div>
          </div>
        </section>

        {/* Immediate Storefront Showcase directly below the Rectangular Panel */}
        <section id="catalogo" className="max-w-7xl mx-auto px-4 sm:px-6 pt-3 pb-12 space-y-4">
          {/* Compact Single-Row Toolbar: Discovery Lenses + Search */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
              <div className="inline-flex items-center p-1 bg-surface-track rounded-lg shrink-0">
                {(
                  [
                    { id: 'todos', label: 'Todos' },
                    { id: 'destaques', label: 'Destaques' },
                    { id: 'lancamentos', label: 'Lançamentos' },
                    { id: 'mais-procurados', label: 'Mais Procurados' },
                    { id: 'presentes', label: 'Presentes' },
                    { id: 'ofertas', label: 'Ofertas' },
                    { id: 'favoritos', label: `Favoritos (${favoriteIds.length})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilterMode(tab.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      filterMode === tab.id
                        ? 'bg-surface text-ink shadow-xs'
                        : 'text-ink-secondary hover:text-ink'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 w-full lg:w-auto shrink-0">
              <div className="relative flex-1 lg:w-64">
                <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar na vitrine..."
                  aria-label="Buscar produtos no catálogo"
                  className="w-full pl-9 pr-3 py-1.5 text-xs sm:text-sm bg-surface border border-line-strong rounded-lg focus:outline-none focus:border-brand"
                />
              </div>
              <select
                value={selectedOccasion}
                onChange={(e) => setSelectedOccasion(e.target.value)}
                aria-label="Filtrar por ocasião"
                className="px-2.5 py-1.5 text-xs bg-surface border border-line-strong rounded-lg text-ink-secondary focus:outline-none focus:border-brand shrink-0"
              >
                {BOUTIQUE_OCCASIONS.map((occ) => (
                  <option key={occ} value={occ}>
                    {occ}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Slim Single-Row Interactive Categories Bar */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedCategory('Todas')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                selectedCategory === 'Todas'
                  ? 'bg-brand text-white border-brand'
                  : 'bg-surface text-ink-secondary border-line hover:border-brand'
              }`}
            >
              Todas
            </button>
            {activeCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.name)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  selectedCategory === cat.name
                    ? 'bg-brand text-white border-brand'
                    : 'bg-surface text-ink-secondary border-line hover:border-brand'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          {/* Uniform 3-Column Boutique Product Grid */}
          {activeProducts.length === 0 ? (
            <div className="bg-surface border border-line rounded-2xl p-12 text-center space-y-3">
              <p className="font-editorial text-2xl font-semibold text-ink">
                Nenhum produto encontrado neste filtro
              </p>
              <p className="text-sm text-ink-secondary">
                {filterMode === 'favoritos'
                  ? 'Clique no ícone de coração nas peças que você amar para salvá-las aqui.'
                  : 'Tente limpar a busca ou explorar outras categorias e ocasiões da vitrine LA’BELLE.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('Todas');
                  setSelectedOccasion('Todas as ocasiões');
                  setSearchQuery('');
                  setFilterMode('todos');
                }}
                className="px-4 py-2 text-sm font-medium text-brand-ink border border-line-strong rounded-lg hover:bg-surface-alt"
              >
                Ver toda a vitrine
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
              {activeProducts.map((product) => {
                const hasPromo = isOnPromotion(product);
                const effective = getEffectivePrice(product);
                const isFav = favoriteIds.includes(product.id);
                const variationCount = product.variations?.filter((v) => v.trim()).length ?? 0;
                const orderData = buildWhatsAppOrderLink({
                  whatsappNumber: settings.whatsappNumber,
                  product,
                  baseUrl,
                });

                return (
                  <article
                    key={product.id}
                    className="group bg-surface border border-line hover:border-champagne/80 rounded-2xl overflow-hidden flex flex-col transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md"
                  >
                    <div className="relative aspect-[4/3] w-full bg-surface-soft overflow-hidden">
                      <button
                        type="button"
                        onClick={() => onSelectProduct(product.slug || product.id)}
                        className="w-full h-full text-left block"
                        aria-label={`Ver detalhes de ${product.name}`}
                      >
                        <SafeImage
                          src={product.images?.[0]}
                          alt={product.name}
                          fallbackTitle={product.name}
                          className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleFavorite(product.id)}
                        aria-label={
                          isFav
                            ? `Remover ${product.name} dos favoritos`
                            : `Favoritar ${product.name}`
                        }
                        className="absolute top-3 right-3 w-9 h-9 rounded-full bg-surface/90 backdrop-blur-xs border border-line flex items-center justify-center hover:scale-105 transition-transform"
                      >
                        <Heart
                          className={`w-4 h-4 ${
                            isFav ? 'fill-[#E11D48] text-[#E11D48]' : 'text-ink-secondary'
                          }`}
                        />
                      </button>
                    </div>

                    <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                      <div className="space-y-1.5">
                        <p className="text-[11px] font-medium text-ink-muted">
                          {product.category}
                          {product.featured ? ' · Destaque' : ''}
                          {hasPromo ? ' · Oferta' : ''}
                          {product.isLaunch ? ' · Lançamento' : ''}
                        </p>
                        <button
                          type="button"
                          onClick={() => onSelectProduct(product.slug || product.id)}
                          className="text-left block w-full"
                        >
                          <h3 className="font-editorial text-xl font-semibold text-ink group-hover:text-brand-ink transition-colors leading-snug line-clamp-2">
                            {product.name}
                          </h3>
                        </button>
                        <p className="text-xs text-ink-secondary line-clamp-2 leading-relaxed">
                          {product.description}
                        </p>
                        {variationCount > 0 && (
                          <p className="text-[11px] text-brand-kicker pt-0.5 truncate">
                            {variationCount} {variationCount === 1 ? 'variação' : 'variações'}:{' '}
                            {product.variations!.slice(0, 2).join(' · ')}
                          </p>
                        )}
                      </div>

                      <div className="space-y-3 pt-3 border-t border-line-subtle">
                        <div className="flex items-baseline justify-between gap-2">
                          <div className="flex items-baseline gap-2">
                            <span className="font-mono tabular-nums text-lg font-semibold text-brand-ink">
                              {formatBRL(effective)}
                            </span>
                            {hasPromo && (
                              <span className="font-mono tabular-nums text-xs text-ink-muted line-through">
                                {formatBRL(product.price)}
                              </span>
                            )}
                          </div>
                          {product.productionTime && (
                            <span className="text-[11px] text-ink-muted whitespace-nowrap">
                              {product.productionTime}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <a
                            href={orderData.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-brand text-white text-xs font-semibold hover:bg-brand-hover transition-colors whitespace-nowrap"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            Encomendar
                          </a>
                          <button
                            type="button"
                            onClick={() => handleAddToBag(product)}
                            aria-label={`Adicionar ${product.name} à sacola`}
                            title="Adicionar à Sacola"
                            className="p-2.5 rounded-xl border border-line-strong text-brand-ink hover:border-champagne hover:bg-surface-alt transition-colors shrink-0"
                          >
                            {addedFeedbackId === product.id ? (
                              <Check className="w-4 h-4 text-[#16A34A]" />
                            ) : (
                              <ShoppingBag className="w-4 h-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => onSelectProduct(product.slug || product.id)}
                            className="px-3 py-2.5 rounded-xl border border-line text-xs font-medium text-ink-secondary hover:bg-surface-alt transition-colors whitespace-nowrap"
                          >
                            Detalhes
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Customer Testimonials — rendered strictly when registered in Identidade da Marca */}
        {registeredTestimonials.length > 0 && (
          <section className="bg-surface-alt border-t border-line py-14" data-testid="testimonials-section">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
              <div className="max-w-xl space-y-2">
                <div className="flex items-center gap-3">
                  <span className="h-[1.5px] w-7 bg-champagne" aria-hidden="true" />
                  <p className="text-xs font-medium uppercase tracking-widest text-brand-kicker">
                    Carinho que Encanta
                  </p>
                </div>
                <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-ink">
                  Histórias de Quem Já Recebeu LA’BELLE
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {registeredTestimonials.map((item) => (
                  <blockquote
                    key={item.id}
                    className="bg-surface border border-line rounded-2xl p-6 flex flex-col justify-between gap-5"
                  >
                    <div className="space-y-3">
                      <span
                        aria-hidden="true"
                        className="font-editorial text-4xl leading-none text-champagne block"
                      >
                        “
                      </span>
                      <p className="text-sm text-ink-secondary leading-relaxed">{item.quote}</p>
                    </div>
                    <footer className="pt-4 border-t border-line-subtle space-y-0.5">
                      <p className="text-sm font-semibold text-ink">{item.authorName}</p>
                      {item.locationOrRole && (
                        <p className="text-xs text-ink-muted">{item.locationOrRole}</p>
                      )}
                      {item.productName && (
                        <p className="text-[11px] font-medium text-brand-kicker pt-1">
                          {item.productName}
                        </p>
                      )}
                    </footer>
                  </blockquote>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Brand Craftsmanship, Story & Social Links Section */}
        <section id="sobre" className="bg-surface border-t border-line">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <div className="space-y-2.5">
                <div className="h-[2px] w-10 bg-champagne" aria-hidden="true" />
                <h3 className="font-editorial text-xl font-semibold text-ink">Produção Artesanal</h3>
                <p className="text-sm text-ink-secondary leading-relaxed">
                  {settings.aboutText || `Cada item é personalizado com o seu nome, tema ou identidade visual. Prazo médio: ${settings.defaultProductionTime}.`}
                </p>
              </div>
              <div className="space-y-2.5">
                <div className="h-[2px] w-10 bg-champagne" aria-hidden="true" />
                <h3 className="font-editorial text-xl font-semibold text-ink">Formas de Pagamento</h3>
                <p className="text-sm text-ink-secondary leading-relaxed">{settings.paymentMethods}.</p>
              </div>
              <div className="space-y-2.5">
                <div className="h-[2px] w-10 bg-champagne" aria-hidden="true" />
                <h3 className="font-editorial text-xl font-semibold text-ink">
                  Horário de Atendimento
                </h3>
                <p className="text-sm text-ink-secondary leading-relaxed">{settings.businessHours}.</p>
                {(settings.instagramUrl || settings.facebookUrl) && (
                  <div className="flex flex-wrap items-center gap-4 pt-2 text-xs text-ink-secondary">
                    {settings.instagramUrl && (
                      <a
                        href={settings.instagramUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 hover:text-brand-ink transition-colors whitespace-nowrap"
                      >
                        <Instagram className="w-4 h-4 text-brand-kicker" />
                        Instagram
                        <ExternalLink className="w-3 h-3 opacity-60" />
                      </a>
                    )}
                    {settings.facebookUrl && (
                      <a
                        href={settings.facebookUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 hover:text-brand-ink transition-colors whitespace-nowrap"
                      >
                        <Facebook className="w-4 h-4 text-brand-kicker" />
                        Facebook
                        <ExternalLink className="w-3 h-3 opacity-60" />
                      </a>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-canvas border-t border-line py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-ink-muted">
          <div className="flex items-center gap-3">
            <LaBelleLogo
              logoUrl={settings.logoUrl}
              brandName={settings.brandName}
              logoScale={Math.min(settings.logoScale ?? 1, 1.05)}
              compact
            />
            <span className="hidden sm:inline text-line-strong">|</span>
            <p className="hidden sm:block">{settings.slogan}</p>
          </div>
          <div className="flex items-center gap-4">
            <ThemeToggleButton theme={theme} onToggle={onToggleTheme} showLabel />
            <button
              type="button"
              onClick={onOpenAdmin}
              className="text-brand-ink hover:underline font-medium"
            >
              Painel Administrativo
            </button>
          </div>
        </div>
      </footer>

      {/* Subtle Floating WhatsApp Quick Access Button */}
      <a
        href={directWhatsAppUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Atendimento rápido pelo WhatsApp LA’BELLE"
        title="Falar com a LA’BELLE pelo WhatsApp"
        className="fixed bottom-4 right-4 z-30 w-11 h-11 rounded-full bg-brand text-white inline-flex items-center justify-center shadow-lg hover:bg-brand-hover hover:scale-105 transition-all border border-champagne/60"
      >
        <MessageCircle className="w-5 h-5" />
      </a>

      <OrderBagDrawer
        open={bagOpen}
        items={bagItems}
        settings={settings}
        baseUrl={baseUrl}
        onClose={() => setBagOpen(false)}
        onUpdateQuantity={(key, delta) => setBagItems((prev) => updateBagQuantity(prev, key, delta))}
        onClearBag={() => setBagItems([])}
      />
    </div>
  );
};
