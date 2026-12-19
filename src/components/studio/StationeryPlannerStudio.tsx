import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Calendar,
  Copy,
  Download,
  Eye,
  FileText,
  Layers,
  Plus,
  Save,
  Sparkles,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  CoverDesignSpec,
  MioloLeafType,
  MioloTemplateRecord,
  MockupProductSpec,
  PlannerLayoutId,
  PlannerMioloConfig,
} from '../../types';
import {
  generateAnnualPlannerPages,
  getBrazilianHolidays,
  getDefaultPlannerConfig,
  isLeapYear,
  MIOLO_LEAF_OPTIONS,
  MONTH_NAMES_PT,
  PLANNER_LAYOUT_OPTIONS,
} from '../../lib/plannerEngine';
import { calculateSpineWidthMm, computeOpenCoverDimensions } from '../../lib/productionPreflight';
import {
  exportOpenCoverPdf,
  exportPlannerMioloPdf,
  renderCoverCanvasDataUrl,
} from '../../lib/studioPdfExporter';

interface StationeryPlannerStudioProps {
  products: MockupProductSpec[];
  mioloTemplates: MioloTemplateRecord[];
  onSaveMioloTemplate: (tpl: MioloTemplateRecord) => void;
  onDeleteMioloTemplate: (id: string) => void;
  onApplyCoverToMockup3D: (frontDataUrl: string, backDataUrl: string, productId: string, spineColor: string) => void;
  onSaveStudioProject: (title: string, type: 'capa' | 'agenda', previewUrl: string, snapshotJson: string) => void;
  onNotify: (msg: string) => void;
}

const COVER_THEMES: Array<{
  id: CoverDesignSpec['themeId'];
  name: string;
  primary: string;
  secondary: string;
  accent: string;
  text: string;
}> = [
  { id: 'lilac-boutique', name: 'Lilás Boutique LA’BELLE', primary: '#E9DDF2', secondary: '#F8F4FC', accent: '#D8C2A0', text: '#39343D' },
  { id: 'floral-champagne', name: 'Champagne & Seda', primary: '#F3E8D8', secondary: '#FFFDF9', accent: '#9874B8', text: '#39343D' },
  { id: 'executive-plum', name: 'Ameixa Executiva', primary: '#6B4C86', secondary: '#453159', accent: '#D8C2A0', text: '#FFFFFF' },
  { id: 'minimal-chic', name: 'Minimalista Branco', primary: '#FFFFFF', secondary: '#F5EFF9', accent: '#D8C2A0', text: '#39343D' },
  { id: 'kids-dreams', name: 'Sonhos Infantis', primary: '#F8E3EE', secondary: '#F2ECFA', accent: '#9874B8', text: '#39343D' },
  { id: 'botanical-soft', name: 'Botânico Suave', primary: '#E6EFEA', secondary: '#F7FBF8', accent: '#D8C2A0', text: '#39343D' },
];

export const StationeryPlannerStudio: React.FC<StationeryPlannerStudioProps> = ({
  products,
  mioloTemplates,
  onSaveMioloTemplate,
  onDeleteMioloTemplate,
  onApplyCoverToMockup3D,
  onSaveStudioProject,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState<'capas' | 'miolos'>('miolos');

  // --- COVER DESIGNER STATE ---
  const stationeryProducts = useMemo(
    () => products.filter((p) => p.category === 'papelaria-personalizada' && (p.geometry === 'book' || p.geometry === 'binder')),
    [products]
  );
  const [coverSpec, setCoverSpec] = useState<CoverDesignSpec>({
    productId: stationeryProducts[0]?.id || 'agenda-a5-wireo',
    title: 'Agenda Boutique',
    subtitle: 'Planejamento & Organização',
    personName: 'Camila Ferreira',
    yearLabel: '2026',
    phrase: 'Sua criatividade, nossa identidade.',
    themeId: 'lilac-boutique',
    primaryColor: '#E9DDF2',
    secondaryColor: '#F8F4FC',
    accentColor: '#D8C2A0',
    textColor: '#39343D',
    fontStyle: 'serif',
    photoDataUrl: null,
    spineText: 'Agenda Boutique 2026 · Camila',
    backPhrase: 'Feito à mão com carinho · LA’BELLE',
    showBrandSeal: true,
    pageCountForSpine: 220,
    paperGsm: 90,
    bindingType: 'wire-o',
  });
  const [coverView, setCoverView] = useState<'front' | 'back' | 'open'>('front');
  const [coverPreviewUrl, setCoverPreviewUrl] = useState<string>('');
  const coverPhotoInputRef = useRef<HTMLInputElement | null>(null);

  const selectedCoverProduct = useMemo(
    () => stationeryProducts.find((p) => p.id === coverSpec.productId) || stationeryProducts[0] || products[0],
    [stationeryProducts, coverSpec.productId, products]
  );

  const openCoverDims = useMemo(
    () =>
      computeOpenCoverDimensions({
        coverWidthMm: selectedCoverProduct.widthMm,
        coverHeightMm: selectedCoverProduct.heightMm,
        bleedMm: selectedCoverProduct.bleedMm,
        pageCount: coverSpec.pageCountForSpine,
        paperGsm: coverSpec.paperGsm,
        bindingType: coverSpec.bindingType,
      }),
    [selectedCoverProduct, coverSpec.pageCountForSpine, coverSpec.paperGsm, coverSpec.bindingType]
  );

  useEffect(() => {
    let cancelled = false;
    void renderCoverCanvasDataUrl(coverSpec, coverView, selectedCoverProduct).then((url) => {
      if (!cancelled) setCoverPreviewUrl(url);
    });
    return () => {
      cancelled = true;
    };
  }, [coverSpec, coverView, selectedCoverProduct]);

  // --- PLANNER / MIOLO GENERATOR STATE ---
  const [plannerConfig, setPlannerConfig] = useState<PlannerMioloConfig>(() => getDefaultPlannerConfig(2026));
  const [customDateMonth, setCustomDateMonth] = useState(3);
  const [customDateDay, setCustomDateDay] = useState(15);
  const [customDateLabel, setCustomDateLabel] = useState('');
  const [templateSaveName, setTemplateSaveName] = useState('');
  const [previewSpreadIndex, setPreviewSpreadIndex] = useState(0);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const generatedPages = useMemo(() => generateAnnualPlannerPages(plannerConfig), [plannerConfig]);
  const holidaysForYear = useMemo(
    () => getBrazilianHolidays(plannerConfig.year, plannerConfig.includeCommercialDates),
    [plannerConfig.year, plannerConfig.includeCommercialDates]
  );
  const spineMm = useMemo(
    () => calculateSpineWidthMm(generatedPages.length, plannerConfig.paperGsm, plannerConfig.bindingType),
    [generatedPages.length, plannerConfig.paperGsm, plannerConfig.bindingType]
  );

  const safeSpreadIndex = Math.min(previewSpreadIndex, Math.max(0, Math.floor((generatedPages.length - 1) / 2)));
  const leftPreviewPage = generatedPages[safeSpreadIndex * 2];
  const rightPreviewPage = generatedPages[safeSpreadIndex * 2 + 1];

  const handleApplyTheme = (theme: (typeof COVER_THEMES)[number]) => {
    setCoverSpec((prev) => ({
      ...prev,
      themeId: theme.id,
      primaryColor: theme.primary,
      secondaryColor: theme.secondary,
      accentColor: theme.accent,
      textColor: theme.text,
    }));
  };

  const handleCoverPhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setCoverSpec((prev) => ({ ...prev, photoDataUrl: String(reader.result || '') }));
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSendCoverTo3D = async () => {
    const [frontUrl, backUrl] = await Promise.all([
      renderCoverCanvasDataUrl(coverSpec, 'front', selectedCoverProduct),
      renderCoverCanvasDataUrl(coverSpec, 'back', selectedCoverProduct),
    ]);
    onApplyCoverToMockup3D(frontUrl, backUrl, selectedCoverProduct.id, coverSpec.primaryColor);
  };

  const handleExportCoverPdf = async () => {
    const fileName = await exportOpenCoverPdf(coverSpec, selectedCoverProduct);
    onNotify(`Capa aberta com lombada (${openCoverDims.spineWidthMm} mm) exportada: ${fileName}`);
  };

  const handleFormatChange = (fmt: PlannerMioloConfig['formatId']) => {
    if (fmt === 'A5') setPlannerConfig((p) => ({ ...p, formatId: fmt, widthMm: 148, heightMm: 210 }));
    else if (fmt === 'A6') setPlannerConfig((p) => ({ ...p, formatId: fmt, widthMm: 105, heightMm: 148 }));
    else if (fmt === 'B5') setPlannerConfig((p) => ({ ...p, formatId: fmt, widthMm: 176, heightMm: 250 }));
    else setPlannerConfig((p) => ({ ...p, formatId: 'custom' }));
  };

  const handleAddCustomDate = () => {
    if (!customDateLabel.trim()) return;
    setPlannerConfig((prev) => ({
      ...prev,
      customDates: [
        ...prev.customDates,
        {
          id: `cd-${Date.now()}`,
          month: customDateMonth,
          day: customDateDay,
          label: customDateLabel.trim(),
        },
      ],
    }));
    setCustomDateLabel('');
  };

  const handleExportMioloPdf = () => {
    setIsExportingPdf(true);
    try {
      const { fileName, exportedPages } = exportPlannerMioloPdf(plannerConfig, generatedPages);
      onNotify(`PDF de impressão gerado com ${exportedPages} páginas (${fileName}).`);
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleSaveAsMioloTemplate = () => {
    const name = templateSaveName.trim() || `${plannerConfig.title} (${plannerConfig.formatId})`;
    const now = new Date().toISOString();
    const record: MioloTemplateRecord = {
      id: `miolo-${Date.now()}`,
      name,
      category: plannerConfig.dated ? `Agenda ${plannerConfig.year}` : 'Miolo Permanente',
      description: `${PLANNER_LAYOUT_OPTIONS.find((l) => l.id === plannerConfig.layoutId)?.label || ''} · Frente: ${plannerConfig.frontLeafType} / Verso: ${plannerConfig.backLeafType}`,
      config: plannerConfig,
      isFavorite: true,
      createdAt: now,
      updatedAt: now,
    };
    onSaveMioloTemplate(record);
    setTemplateSaveName('');
    onNotify(`Modelo de miolo "${name}" salvo em Meus Modelos de Miolo!`);
  };

  return (
    <div className="space-y-5">
      {/* Sub-navigation: Capas vs Miolos & Agendas */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E9DDF2] bg-[var(--surface-card)] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('miolos')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
              subTab === 'miolos'
                ? 'bg-[#9874B8] text-white shadow-sm'
                : 'bg-[var(--surface-soft)] text-[var(--ink-main)] hover:bg-[#E9DDF2]'
            }`}
          >
            <Calendar className="h-3.5 w-3.5" />
            Gerador de Miolos & Agendas Anuais
          </button>
          <button
            type="button"
            onClick={() => setSubTab('capas')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
              subTab === 'capas'
                ? 'bg-[#9874B8] text-white shadow-sm'
                : 'bg-[var(--surface-soft)] text-[var(--ink-main)] hover:bg-[#E9DDF2]'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            Criador de Capas (Frente · Lombada · Verso)
          </button>
        </div>

        <div className="text-xs text-[var(--ink-muted)]">
          {subTab === 'miolos'
            ? `${generatedPages.length} páginas calculadas · Lombada aprox. ${spineMm} mm`
            : `Capa aberta: ${openCoverDims.totalWidthMm} × ${openCoverDims.totalHeightMm} mm (lombada ${openCoverDims.spineWidthMm} mm)`}
        </div>
      </div>

      {subTab === 'capas' ? (
        /* ================= CAPAS (FRENTE · LOMBADA · VERSO) ================= */
        <div className="grid gap-5 lg:grid-cols-[360px_minmax(0,1fr)]">
          <div className="space-y-4 rounded-2xl border border-[#E9DDF2] bg-[var(--surface-card)] p-4">
            <h3 className="text-sm font-semibold text-[var(--ink-main)]">Personalização da Capa</h3>

            <label className="block text-xs font-medium text-[var(--ink-main)]">
              Modelo de Papelaria
              <select
                value={coverSpec.productId}
                onChange={(e) => setCoverSpec((p) => ({ ...p, productId: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)] px-3 py-2 text-xs"
              >
                {stationeryProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.widthMm}×{p.heightMm}mm)
                  </option>
                ))}
              </select>
            </label>

            <div>
              <p className="mb-1.5 text-xs font-medium text-[var(--ink-main)]">Temas Prontos LA’BELLE</p>
              <div className="grid grid-cols-2 gap-1.5">
                {COVER_THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleApplyTheme(t)}
                    className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-[11px] font-medium transition ${
                      coverSpec.themeId === t.id
                        ? 'border-[#9874B8] bg-[#F5EFF9] dark:bg-[#9874B8]/20'
                        : 'border-[#E9DDF2] bg-[var(--surface-soft)]'
                    }`}
                  >
                    <span className="h-4 w-4 shrink-0 rounded-full border border-black/15" style={{ background: t.primary }} />
                    <span className="truncate">{t.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="text-xs font-medium text-[var(--ink-main)]">
                Título Principal
                <input
                  type="text"
                  value={coverSpec.title}
                  onChange={(e) => setCoverSpec((p) => ({ ...p, title: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)] px-3 py-1.5 text-xs"
                />
              </label>
              <label className="text-xs font-medium text-[var(--ink-main)]">
                Ano / Edição
                <input
                  type="text"
                  value={coverSpec.yearLabel}
                  onChange={(e) => setCoverSpec((p) => ({ ...p, yearLabel: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)] px-3 py-1.5 text-xs"
                />
              </label>
            </div>

            <label className="block text-xs font-medium text-[var(--ink-main)]">
              Nome Personalizado na Capa
              <input
                type="text"
                value={coverSpec.personName}
                onChange={(e) => setCoverSpec((p) => ({ ...p, personName: e.target.value }))}
                placeholder="Ex: Maria Clara"
                className="mt-1 w-full rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)] px-3 py-1.5 text-xs"
              />
            </label>

            <label className="block text-xs font-medium text-[var(--ink-main)]">
              Frase de Capa
              <input
                type="text"
                value={coverSpec.phrase}
                onChange={(e) => setCoverSpec((p) => ({ ...p, phrase: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)] px-3 py-1.5 text-xs"
              />
            </label>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="text-xs font-medium text-[var(--ink-main)]">
                Texto da Lombada
                <input
                  type="text"
                  value={coverSpec.spineText}
                  onChange={(e) => setCoverSpec((p) => ({ ...p, spineText: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)] px-2.5 py-1.5 text-xs"
                />
              </label>
              <label className="text-xs font-medium text-[var(--ink-main)]">
                Tipografia
                <select
                  value={coverSpec.fontStyle}
                  onChange={(e) => setCoverSpec((p) => ({ ...p, fontStyle: e.target.value as CoverDesignSpec['fontStyle'] }))}
                  className="mt-1 w-full rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)] px-2.5 py-1.5 text-xs"
                >
                  <option value="serif">Boutique Serifada</option>
                  <option value="sans">Moderna Limpa</option>
                  <option value="script">Editorial Itálica</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <label className="text-[11px] text-[var(--ink-muted)]">
                Páginas Miolo
                <input
                  type="number"
                  min={40}
                  max={500}
                  step={10}
                  value={coverSpec.pageCountForSpine}
                  onChange={(e) => setCoverSpec((p) => ({ ...p, pageCountForSpine: Number(e.target.value) }))}
                  className="mt-1 w-full rounded-lg border border-[#E9DDF2] bg-[var(--surface-soft)] px-2 py-1 text-xs"
                />
              </label>
              <label className="text-[11px] text-[var(--ink-muted)]">
                Papel (g)
                <select
                  value={coverSpec.paperGsm}
                  onChange={(e) => setCoverSpec((p) => ({ ...p, paperGsm: Number(e.target.value) as 75 | 90 | 120 }))}
                  className="mt-1 w-full rounded-lg border border-[#E9DDF2] bg-[var(--surface-soft)] px-2 py-1 text-xs"
                >
                  <option value={75}>75g</option>
                  <option value={90}>90g</option>
                  <option value={120}>120g</option>
                </select>
              </label>
              <label className="text-[11px] text-[var(--ink-muted)]">
                Cor Primária
                <input
                  type="color"
                  value={coverSpec.primaryColor}
                  onChange={(e) => setCoverSpec((p) => ({ ...p, primaryColor: e.target.value }))}
                  className="mt-1 h-7 w-full cursor-pointer rounded border border-[#E9DDF2] bg-transparent"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <input
                ref={coverPhotoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleCoverPhotoUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => coverPhotoInputRef.current?.click()}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)] px-3 py-2 text-xs font-semibold text-[var(--ink-main)] hover:bg-[#E9DDF2]"
              >
                <Upload className="h-3.5 w-3.5" />
                {coverSpec.photoDataUrl ? 'Trocar Foto' : 'Adicionar Foto na Capa'}
              </button>
              {coverSpec.photoDataUrl && (
                <button
                  type="button"
                  onClick={() => setCoverSpec((p) => ({ ...p, photoDataUrl: null }))}
                  className="rounded-xl border border-rose-200 px-2.5 py-2 text-xs text-rose-600"
                >
                  Remover
                </button>
              )}
            </div>
          </div>

          {/* Right: Live Cover Preview + 3D Handoff + Open Cover PDF Export */}
          <div className="flex flex-col rounded-2xl border border-[#E9DDF2] bg-[var(--surface-card)] p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {([
                  { id: 'front', label: 'Frente' },
                  { id: 'back', label: 'Verso' },
                  { id: 'open', label: 'Capa Aberta + Lombada' },
                ] as const).map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setCoverView(v.id)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                      coverView === v.id
                        ? 'bg-[#9874B8] text-white'
                        : 'bg-[var(--surface-soft)] text-[var(--ink-main)]'
                    }`}
                  >
                    {v.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleSendCoverTo3D}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#9874B8] px-3.5 py-2 text-xs font-semibold text-white hover:opacity-95"
                >
                  <Layers className="h-3.5 w-3.5" />
                  Ver no Mockup 3D
                </button>
                <button
                  type="button"
                  onClick={handleExportCoverPdf}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8C2A0] bg-[var(--surface-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--ink-main)] hover:bg-[#F5EFF9]"
                >
                  <Download className="h-3.5 w-3.5" />
                  PDF Capa Aberta
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSaveStudioProject(
                      `Capa · ${coverSpec.title} (${coverSpec.personName || coverSpec.yearLabel})`,
                      'capa',
                      coverPreviewUrl,
                      JSON.stringify(coverSpec)
                    )
                  }
                  className="rounded-xl border border-[#E9DDF2] px-3 py-2 text-xs font-semibold text-[var(--ink-main)] hover:bg-[#F5EFF9]"
                >
                  Salvar
                </button>
              </div>
            </div>

            <div className="flex flex-1 items-center justify-center rounded-2xl border border-[#E9DDF2] bg-[var(--surface-soft)] p-6">
              {coverPreviewUrl ? (
                <img
                  src={coverPreviewUrl}
                  alt="Pré-visualização da capa personalizada"
                  className="max-h-[460px] w-auto rounded-lg shadow-xl"
                />
              ) : (
                <div className="text-xs text-[var(--ink-muted)]">Renderizando capa...</div>
              )}
            </div>

            <div className="mt-3 grid grid-cols-3 gap-3 rounded-xl bg-[var(--surface-soft)] p-3 text-center text-xs">
              <div>
                <span className="block text-[10px] text-[var(--ink-muted)]">Lombada Calculada</span>
                <strong className="text-[var(--ink-main)]">{openCoverDims.spineWidthMm} mm</strong>
              </div>
              <div>
                <span className="block text-[10px] text-[var(--ink-muted)]">Capa Aberta + Sangria</span>
                <strong className="text-[var(--ink-main)]">
                  {openCoverDims.totalWidthMm} × {openCoverDims.totalHeightMm} mm
                </strong>
              </div>
              <div>
                <span className="block text-[10px] text-[var(--ink-muted)]">Resolução 300 DPI</span>
                <strong className="text-[var(--ink-main)]">
                  {openCoverDims.totalWidthPx} × {openCoverDims.totalHeightPx} px
                </strong>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* ================= GERADOR DE MIOLOS & AGENDAS ANUAIS ================= */
        <div className="grid gap-5 lg:grid-cols-[380px_minmax(0,1fr)]">
          {/* Left: Planner & Front/Back Leaf Configurator */}
          <div className="space-y-4 rounded-2xl border border-[#E9DDF2] bg-[var(--surface-card)] p-4">
            <div>
              <h3 className="text-sm font-semibold text-[var(--ink-main)]">Configurar Agenda / Planner</h3>
              <p className="text-[11px] text-[var(--ink-muted)]">
                Calendário automático com anos bissextos, feriados nacionais e imposição frente e verso.
              </p>
            </div>

            <label className="block text-xs font-medium text-[var(--ink-main)]">
              Título do Miolo
              <input
                type="text"
                value={plannerConfig.title}
                onChange={(e) => setPlannerConfig((p) => ({ ...p, title: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)] px-3 py-2 text-xs"
              />
            </label>

            <label className="block text-xs font-medium text-[var(--ink-main)]">
              Modelo de Agenda / Planner (13 opções)
              <select
                value={plannerConfig.layoutId}
                onChange={(e) => {
                  const id = e.target.value as PlannerLayoutId;
                  const opt = PLANNER_LAYOUT_OPTIONS.find((o) => o.id === id);
                  setPlannerConfig((p) => ({ ...p, layoutId: id, dated: opt ? opt.defaultDated : p.dated }));
                }}
                className="mt-1 w-full rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)] px-3 py-2 text-xs"
              >
                {PLANNER_LAYOUT_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-3 gap-2">
              <label className="text-xs font-medium text-[var(--ink-main)]">
                Ano
                <select
                  value={plannerConfig.year}
                  onChange={(e) => setPlannerConfig((p) => ({ ...p, year: Number(e.target.value) }))}
                  disabled={!plannerConfig.dated}
                  className="mt-1 w-full rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)] px-2.5 py-2 text-xs disabled:opacity-50"
                >
                  {[2025, 2026, 2027, 2028, 2029, 2030, 2031, 2032].map((yr) => (
                    <option key={yr} value={yr}>
                      {yr} {isLeapYear(yr) ? '(Bissexto)' : ''}
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-xs font-medium text-[var(--ink-main)]">
                Mês Inicial
                <select
                  value={plannerConfig.startMonth}
                  onChange={(e) => {
                    const sm = Number(e.target.value);
                    setPlannerConfig((p) => ({ ...p, startMonth: sm, endMonth: Math.max(sm, p.endMonth) }));
                  }}
                  disabled={!plannerConfig.dated}
                  className="mt-1 w-full rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)] px-2 py-2 text-xs disabled:opacity-50"
                >
                  {MONTH_NAMES_PT.map((m, i) => (
                    <option key={m} value={i + 1}>
                      {m.slice(0, 3)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-xs font-medium text-[var(--ink-main)]">
                Mês Final
                <select
                  value={plannerConfig.endMonth}
                  onChange={(e) => setPlannerConfig((p) => ({ ...p, endMonth: Number(e.target.value) }))}
                  disabled={!plannerConfig.dated}
                  className="mt-1 w-full rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)] px-2 py-2 text-xs disabled:opacity-50"
                >
                  {MONTH_NAMES_PT.map((m, i) => (
                    <option key={m} value={i + 1} disabled={i + 1 < plannerConfig.startMonth}>
                      {m.slice(0, 3)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* Front / Back Leaf Designer */}
            <div className="rounded-xl border border-[#D8C2A0]/70 bg-[var(--surface-soft)] p-3">
              <p className="mb-2 text-xs font-semibold text-[var(--ink-main)]">
                Personalização de Folhas (Frente e Verso)
              </p>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-[11px] text-[var(--ink-muted)]">
                  Frente da Folha
                  <select
                    value={plannerConfig.frontLeafType}
                    onChange={(e) =>
                      setPlannerConfig((p) => ({ ...p, frontLeafType: e.target.value as MioloLeafType }))
                    }
                    className="mt-1 w-full rounded-lg border border-[#E9DDF2] bg-[var(--surface-card)] px-2 py-1.5 text-xs"
                  >
                    {MIOLO_LEAF_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-[11px] text-[var(--ink-muted)]">
                  Verso da Folha
                  <select
                    value={plannerConfig.backLeafType}
                    onChange={(e) =>
                      setPlannerConfig((p) => ({ ...p, backLeafType: e.target.value as MioloLeafType }))
                    }
                    className="mt-1 w-full rounded-lg border border-[#E9DDF2] bg-[var(--surface-card)] px-2 py-1.5 text-xs"
                  >
                    {MIOLO_LEAF_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            {/* Format, Imposition, Options */}
            <div className="grid grid-cols-3 gap-2">
              <label className="text-[11px] text-[var(--ink-muted)]">
                Formato
                <select
                  value={plannerConfig.formatId}
                  onChange={(e) => handleFormatChange(e.target.value as PlannerMioloConfig['formatId'])}
                  className="mt-1 w-full rounded-lg border border-[#E9DDF2] bg-[var(--surface-soft)] px-2 py-1.5 text-xs"
                >
                  <option value="A5">A5 (148×210)</option>
                  <option value="A6">A6 (105×148)</option>
                  <option value="B5">B5 (176×250)</option>
                  <option value="custom">Personalizado</option>
                </select>
              </label>

              <label className="text-[11px] text-[var(--ink-muted)]">
                Imposição PDF
                <select
                  value={plannerConfig.impositionMode}
                  onChange={(e) =>
                    setPlannerConfig((p) => ({
                      ...p,
                      impositionMode: e.target.value as PlannerMioloConfig['impositionMode'],
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-[#E9DDF2] bg-[var(--surface-soft)] px-2 py-1.5 text-xs"
                >
                  <option value="duplex">Frente e Verso</option>
                  <option value="single">Página Única</option>
                  <option value="booklet">Livreto (4p)</option>
                </select>
              </label>

              <label className="text-[11px] text-[var(--ink-muted)]">
                Cor Detalhes
                <input
                  type="color"
                  value={plannerConfig.accentColor}
                  onChange={(e) => setPlannerConfig((p) => ({ ...p, accentColor: e.target.value }))}
                  className="mt-1 h-8 w-full cursor-pointer rounded border border-[#E9DDF2] bg-transparent"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <label className="flex items-center gap-2 text-[var(--ink-main)]">
                <input
                  type="checkbox"
                  checked={plannerConfig.dated}
                  onChange={(e) => setPlannerConfig((p) => ({ ...p, dated: e.target.checked }))}
                />
                Miolo Datado
              </label>
              <label className="flex items-center gap-2 text-[var(--ink-main)]">
                <input
                  type="checkbox"
                  checked={plannerConfig.includeBrazilianHolidays}
                  onChange={(e) => setPlannerConfig((p) => ({ ...p, includeBrazilianHolidays: e.target.checked }))}
                />
                Feriados Brasil
              </label>
              <label className="flex items-center gap-2 text-[var(--ink-main)]">
                <input
                  type="checkbox"
                  checked={plannerConfig.includeMonthlyDividers}
                  onChange={(e) => setPlannerConfig((p) => ({ ...p, includeMonthlyDividers: e.target.checked }))}
                />
                Divisórias Mensais
              </label>
              <label className="flex items-center gap-2 text-[var(--ink-main)]">
                <input
                  type="checkbox"
                  checked={plannerConfig.includePageNumbers}
                  onChange={(e) => setPlannerConfig((p) => ({ ...p, includePageNumbers: e.target.checked }))}
                />
                Numeração Automática
              </label>
            </div>

            {/* Custom Commemorative Dates */}
            <div className="rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)]/70 p-3">
              <p className="mb-1.5 text-[11px] font-semibold text-[var(--ink-main)]">
                Adicionar Data Comemorativa Personalizada
              </p>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  min={1}
                  max={31}
                  value={customDateDay}
                  onChange={(e) => setCustomDateDay(Number(e.target.value))}
                  className="w-12 rounded-lg border border-[#E9DDF2] bg-[var(--surface-card)] px-2 py-1 text-xs"
                  title="Dia"
                />
                <select
                  value={customDateMonth}
                  onChange={(e) => setCustomDateMonth(Number(e.target.value))}
                  className="w-20 rounded-lg border border-[#E9DDF2] bg-[var(--surface-card)] px-1.5 py-1 text-xs"
                >
                  {MONTH_NAMES_PT.map((m, i) => (
                    <option key={m} value={i + 1}>
                      {m.slice(0, 3)}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={customDateLabel}
                  onChange={(e) => setCustomDateLabel(e.target.value)}
                  placeholder="Ex: Aniversário Cliente"
                  className="flex-1 rounded-lg border border-[#E9DDF2] bg-[var(--surface-card)] px-2 py-1 text-xs"
                />
                <button
                  type="button"
                  onClick={handleAddCustomDate}
                  className="rounded-lg bg-[#9874B8] px-2.5 text-white"
                  title="Adicionar data"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
              {plannerConfig.customDates.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {plannerConfig.customDates.map((cd) => (
                    <span
                      key={cd.id}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#E9DDF2] px-2 py-0.5 text-[10px] font-medium text-[#39343D]"
                    >
                      {cd.day}/{cd.month} · {cd.label}
                      <button
                        type="button"
                        onClick={() =>
                          setPlannerConfig((p) => ({
                            ...p,
                            customDates: p.customDates.filter((x) => x.id !== cd.id),
                          }))
                        }
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right: Visual Spread Preview + Real Multi-Page PDF Export + Meus Modelos de Miolo */}
          <div className="space-y-4">
            <div className="rounded-2xl border border-[#E9DDF2] bg-[var(--surface-card)] p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-main)]">
                    <Eye className="h-4 w-4 text-[#9874B8]" />
                    Pré-visualização do Miolo Aberto (Frente & Verso)
                  </h3>
                  <p className="text-xs text-[var(--ink-muted)]">
                    {plannerConfig.widthMm} × {plannerConfig.heightMm} mm · Sangria {plannerConfig.bleedMm} mm ·{' '}
                    {generatedPages.length} páginas · {holidaysForYear.length} feriados/datas em {plannerConfig.year}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isExportingPdf}
                    onClick={handleExportMioloPdf}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#9874B8] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-60"
                  >
                    <Download className="h-4 w-4" />
                    {isExportingPdf ? 'Gerando PDF...' : `Exportar PDF Completo (${generatedPages.length}p)`}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onSaveStudioProject(
                        `${plannerConfig.title} (${plannerConfig.year})`,
                        'agenda',
                        '',
                        JSON.stringify(plannerConfig)
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8C2A0] bg-[var(--surface-soft)] px-3 py-2 text-xs font-semibold text-[var(--ink-main)]"
                  >
                    <Save className="h-3.5 w-3.5" />
                    Salvar Projeto
                  </button>
                </div>
              </div>

              {/* Open Book Spread Preview */}
              <div className="rounded-2xl border border-[#E9DDF2] bg-[var(--surface-soft)] p-5">
                <div className="mx-auto grid max-w-2xl grid-cols-1 gap-4 sm:grid-cols-2">
                  {[leftPreviewPage, rightPreviewPage].map((pg, idx) => (
                    <div
                      key={idx}
                      className="flex min-h-[290px] flex-col justify-between rounded-xl border border-[#E9DDF2] bg-white p-4 text-[#39343D] shadow-md"
                    >
                      {pg ? (
                        <>
                          <div>
                            <div
                              className="mb-2.5 rounded-lg px-2.5 py-2"
                              style={{ backgroundColor: '#F5EFF9', borderLeft: `3px solid ${plannerConfig.accentColor}` }}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-bold" style={{ color: plannerConfig.accentColor }}>
                                  {pg.title}
                                </span>
                                <span className="text-[9px] uppercase text-[#817A86]">
                                  {pg.side === 'front' ? 'Frente' : 'Verso'}
                                </span>
                              </div>
                              {pg.subtitle && <p className="text-[9px] text-[#817A86]">{pg.subtitle}</p>}
                            </div>

                            {pg.dates && pg.dates.length > 0 ? (
                              <div className="space-y-1.5">
                                {pg.dates.slice(0, 7).map((d) => (
                                  <div
                                    key={d.iso}
                                    className="rounded-md border border-[#EFE6F6] px-2 py-1.5 text-[10px]"
                                  >
                                    <div className="flex items-center justify-between font-semibold">
                                      <span>
                                        {String(d.day).padStart(2, '0')} · {d.weekdayLong}
                                      </span>
                                      {d.holidays.length > 0 && (
                                        <span className="text-[9px] text-[#9874B8]">{d.holidays[0]}</span>
                                      )}
                                    </div>
                                    <div className="mt-1 h-px bg-[#F2EBF8]" />
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <div className="space-y-2.5 pt-2">
                                <p className="text-[10px] font-medium text-[#817A86]">
                                  Layout: {MIOLO_LEAF_OPTIONS.find((l) => l.id === pg.leafType)?.label}
                                </p>
                                {Array.from({ length: 8 }).map((_, li) => (
                                  <div key={li} className="h-3 border-b border-dashed border-[#E9DDF2]" />
                                ))}
                              </div>
                            )}
                          </div>

                          <div className="mt-3 flex items-center justify-between text-[9px] text-[#817A86]">
                            <span>Encadernação: {pg.bindingEdge === 'left' ? 'Esquerda' : 'Direita'}</span>
                            {plannerConfig.includePageNumbers && <span>Pág. {pg.pageNumber}</span>}
                          </div>
                        </>
                      ) : (
                        <div className="flex flex-1 items-center justify-center text-xs text-[#817A86]">
                          Fim do miolo
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Spread Navigator */}
                <div className="mt-4 flex items-center justify-center gap-3 text-xs">
                  <button
                    type="button"
                    disabled={safeSpreadIndex === 0}
                    onClick={() => setPreviewSpreadIndex((i) => Math.max(0, i - 1))}
                    className="rounded-lg border border-[#E9DDF2] bg-[var(--surface-card)] px-3 py-1 font-medium disabled:opacity-40"
                  >
                    ← Folha Anterior
                  </button>
                  <span className="text-[var(--ink-muted)]">
                    Lâmina {safeSpreadIndex + 1} de {Math.max(1, Math.ceil(generatedPages.length / 2))}
                  </span>
                  <button
                    type="button"
                    disabled={(safeSpreadIndex + 1) * 2 >= generatedPages.length}
                    onClick={() => setPreviewSpreadIndex((i) => i + 1)}
                    className="rounded-lg border border-[#E9DDF2] bg-[var(--surface-card)] px-3 py-1 font-medium disabled:opacity-40"
                  >
                    Próxima Folha →
                  </button>
                </div>
              </div>
            </div>

            {/* Meus Modelos de Miolo (Reusable Templates) */}
            <div className="rounded-2xl border border-[#E9DDF2] bg-[var(--surface-card)] p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="flex items-center gap-1.5 text-sm font-semibold text-[var(--ink-main)]">
                    <FileText className="h-4 w-4 text-[#9874B8]" />
                    Meus Modelos de Miolo (Reutilizáveis)
                  </h4>
                  <p className="text-[11px] text-[var(--ink-muted)]">
                    Salve suas combinações favoritas de folhas e reaplique em qualquer cliente ou ano.
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={templateSaveName}
                    onChange={(e) => setTemplateSaveName(e.target.value)}
                    placeholder="Nome do novo modelo..."
                    className="rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)] px-3 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleSaveAsMioloTemplate}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#9874B8] px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Salvar Modelo
                  </button>
                </div>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                {mioloTemplates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="flex flex-col justify-between rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)]/70 p-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[var(--ink-main)]">{tpl.name}</span>
                        {tpl.isFavorite && <Star className="h-3.5 w-3.5 text-[#D8C2A0]" fill="currentColor" />}
                      </div>
                      <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">{tpl.description}</p>
                    </div>
                    <div className="mt-2.5 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setPlannerConfig({ ...tpl.config });
                          setPreviewSpreadIndex(0);
                          onNotify(`Modelo "${tpl.name}" carregado no gerador.`);
                        }}
                        className="flex-1 rounded-lg bg-[#9874B8] py-1 text-[11px] font-semibold text-white"
                      >
                        Aplicar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const dup: MioloTemplateRecord = {
                            ...tpl,
                            id: `miolo-${Date.now()}`,
                            name: `${tpl.name} (Cópia)`,
                            isDefault: false,
                            createdAt: new Date().toISOString(),
                            updatedAt: new Date().toISOString(),
                          };
                          onSaveMioloTemplate(dup);
                          onNotify('Modelo de miolo duplicado.');
                        }}
                        className="rounded-lg border border-[#E9DDF2] bg-[var(--surface-card)] p-1.5 text-[var(--ink-muted)] hover:text-[#9874B8]"
                        title="Duplicar modelo"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      {!tpl.isDefault && (
                        <button
                          type="button"
                          onClick={() => onDeleteMioloTemplate(tpl.id)}
                          className="rounded-lg border border-[#E9DDF2] bg-[var(--surface-card)] p-1.5 text-[var(--ink-muted)] hover:text-rose-600"
                          title="Excluir modelo"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
