import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileCheck2,
  FlipHorizontal2,
  Printer,
  Scissors,
  Upload,
  XCircle,
} from 'lucide-react';
import type { MockupProductSpec } from '../../types';
import { runProductionPreflight } from '../../lib/productionPreflight';
import { exportProductionAsset } from '../../lib/studioPdfExporter';

interface ProductionFilesStudioProps {
  products: MockupProductSpec[];
  selectedProductId: string;
  onSelectProductId: (id: string) => void;
  activeArtworkUrl: string | null;
  mockupPreviewUrl: string | null;
  onChangeArtworkUrl: (url: string) => void;
  onNotify: (msg: string) => void;
}

export const ProductionFilesStudio: React.FC<ProductionFilesStudioProps> = ({
  products,
  selectedProductId,
  onSelectProductId,
  activeArtworkUrl,
  mockupPreviewUrl,
  onChangeArtworkUrl,
  onNotify,
}) => {
  const product = useMemo(
    () => products.find((p) => p.id === selectedProductId) || products[0],
    [products, selectedProductId]
  );

  const [dpi, setDpi] = useState<150 | 200 | 300>(300);
  const [bleedMm, setBleedMm] = useState<number>(product.bleedMm);
  const [safeMarginMm, setSafeMarginMm] = useState<number>(product.safeMarginMm);
  const [mirrorEnabled, setMirrorEnabled] = useState<boolean>(Boolean(product.mirrorForPrint));
  const [includeCutMarks, setIncludeCutMarks] = useState<boolean>(true);
  const [artworkNaturalDims, setArtworkNaturalDims] = useState<{ w: number; h: number } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setBleedMm(product.bleedMm);
    setSafeMarginMm(product.safeMarginMm);
    setMirrorEnabled(Boolean(product.mirrorForPrint));
  }, [product]);

  useEffect(() => {
    if (!activeArtworkUrl) {
      setArtworkNaturalDims(null);
      return;
    }
    const img = new Image();
    img.onload = () => setArtworkNaturalDims({ w: img.naturalWidth, h: img.naturalHeight });
    img.onerror = () => setArtworkNaturalDims(null);
    img.src = activeArtworkUrl;
  }, [activeArtworkUrl]);

  const preflight = useMemo(
    () =>
      runProductionPreflight({
        product,
        hasArtwork: Boolean(activeArtworkUrl),
        artworkPixelWidth: artworkNaturalDims?.w,
        artworkPixelHeight: artworkNaturalDims?.h,
        dpi,
        bleedMm,
        safeMarginMm,
        mirrorEnabled,
      }),
    [product, activeArtworkUrl, artworkNaturalDims, dpi, bleedMm, safeMarginMm, mirrorEnabled]
  );

  const handleUploadFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      onChangeArtworkUrl(String(reader.result || ''));
      onNotify('Arte carregada para pré-verificação de produção.');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleExport = async (format: 'png' | 'jpg' | 'pdf' | 'svg') => {
    if (format !== 'svg' && !activeArtworkUrl) {
      onNotify('Carregue uma arte ou envie do Estúdio antes de exportar o arquivo de impressão.');
      return;
    }
    const fileName = await exportProductionAsset({
      artworkDataUrl: activeArtworkUrl || '',
      product,
      format,
      dpi,
      bleedMm,
      mirrorHorizontal: mirrorEnabled,
      includeCutMarks,
    });
    onNotify(`Arquivo de produção gerado: ${fileName}`);
  };

  return (
    <div className="space-y-5">
      {/* Clear separation banner of the 4 production layers */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            title: '1. Arte Editável',
            desc: 'Camadas, textos e variações salvos no projeto LA’BELLE.',
            status: activeArtworkUrl ? 'Vinculada' : 'Aguardando arte',
            ok: Boolean(activeArtworkUrl),
          },
          {
            title: '2. Mockup de Apresentação',
            desc: 'Imagem 3D / estúdio para aprovar com a cliente no WhatsApp.',
            status: mockupPreviewUrl ? 'Pronto' : 'Opcional',
            ok: Boolean(mockupPreviewUrl),
          },
          {
            title: '3. Arquivo de Impressão',
            desc: `${product.widthMm + bleedMm * 2} × ${product.heightMm + bleedMm * 2} mm · ${dpi} DPI`,
            status: preflight.ready ? 'Aprovado' : 'Revisar alertas',
            ok: preflight.ready,
          },
          {
            title: '4. Gabarito / Guia de Corte',
            desc: 'SVG técnico com linha de corte, sangria e área segura.',
            status: 'Sempre disponível',
            ok: true,
          },
        ].map((card) => (
          <div
            key={card.title}
            className="rounded-2xl border border-[#E9DDF2] bg-[var(--surface-card)] p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--ink-main)]">{card.title}</span>
              <span
                className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                  card.ok
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                }`}
              >
                {card.status}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-[var(--ink-muted)]">{card.desc}</p>
          </div>
        ))}
      </div>

      {/* Main Production Configurator + Preflight Checker */}
      <div className="grid gap-5 lg:grid-cols-[360px_minmax(0,1fr)]">
        <div className="space-y-4 rounded-2xl border border-[#E9DDF2] bg-[var(--surface-card)] p-4">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-main)]">
            <Printer className="h-4 w-4 text-[#9874B8]" />
            Parâmetros Técnicos de Impressão
          </h3>

          <label className="block text-xs font-medium text-[var(--ink-main)]">
            Produto de Fabricação
            <select
              value={product.id}
              onChange={(e) => onSelectProductId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)] px-3 py-2 text-xs"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.widthMm}×{p.heightMm}mm)
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-3 gap-2">
            <label className="text-[11px] text-[var(--ink-muted)]">
              Resolução
              <select
                value={dpi}
                onChange={(e) => setDpi(Number(e.target.value) as 150 | 200 | 300)}
                className="mt-1 w-full rounded-lg border border-[#E9DDF2] bg-[var(--surface-soft)] px-2 py-1.5 text-xs"
              >
                <option value={300}>300 DPI</option>
                <option value={200}>200 DPI</option>
                <option value={150}>150 DPI</option>
              </select>
            </label>

            <label className="text-[11px] text-[var(--ink-muted)]">
              Sangria (mm)
              <input
                type="number"
                min={0}
                max={25}
                value={bleedMm}
                onChange={(e) => setBleedMm(Math.max(0, Number(e.target.value) || 0))}
                className="mt-1 w-full rounded-lg border border-[#E9DDF2] bg-[var(--surface-soft)] px-2 py-1.5 text-xs"
              />
            </label>

            <label className="text-[11px] text-[var(--ink-muted)]">
              Segura (mm)
              <input
                type="number"
                min={0}
                max={25}
                value={safeMarginMm}
                onChange={(e) => setSafeMarginMm(Math.max(0, Number(e.target.value) || 0))}
                className="mt-1 w-full rounded-lg border border-[#E9DDF2] bg-[var(--surface-soft)] px-2 py-1.5 text-xs"
              />
            </label>
          </div>

          <div className="space-y-2 rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)] p-3 text-xs">
            <label className="flex items-center justify-between text-[var(--ink-main)]">
              <span className="inline-flex items-center gap-1.5">
                <FlipHorizontal2 className="h-3.5 w-3.5 text-[#9874B8]" />
                Espelhar para Sublimação
              </span>
              <input
                type="checkbox"
                checked={mirrorEnabled}
                onChange={(e) => setMirrorEnabled(e.target.checked)}
                className="accent-[#9874B8]"
              />
            </label>
            <label className="flex items-center justify-between text-[var(--ink-main)]">
              <span className="inline-flex items-center gap-1.5">
                <Scissors className="h-3.5 w-3.5 text-[#9874B8]" />
                Incluir Marcas de Corte no PDF
              </span>
              <input
                type="checkbox"
                checked={includeCutMarks}
                onChange={(e) => setIncludeCutMarks(e.target.checked)}
                className="accent-[#9874B8]"
              />
            </label>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleUploadFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#D8C2A0] bg-[var(--surface-soft)] px-3 py-2.5 text-xs font-semibold text-[var(--ink-main)] hover:bg-[#F5EFF9]"
          >
            <Upload className="h-4 w-4 text-[#9874B8]" />
            {activeArtworkUrl ? 'Substituir Arte de Produção' : 'Carregar Arte para Produção'}
          </button>

          {/* Export Buttons */}
          <div className="space-y-2 pt-1">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
              Exportação Final para Fabricação
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleExport('pdf')}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#9874B8] px-3 py-2.5 text-xs font-semibold text-white hover:opacity-95"
              >
                <Download className="h-3.5 w-3.5" />
                PDF Impressão
              </button>
              <button
                type="button"
                onClick={() => handleExport('png')}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#39343D] px-3 py-2.5 text-xs font-semibold text-white hover:opacity-95"
              >
                <Download className="h-3.5 w-3.5" />
                PNG Alta Res.
              </button>
              <button
                type="button"
                onClick={() => handleExport('jpg')}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)] px-3 py-2 text-xs font-semibold text-[var(--ink-main)]"
              >
                JPG 300 DPI
              </button>
              <button
                type="button"
                onClick={() => handleExport('svg')}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)] px-3 py-2 text-xs font-semibold text-[var(--ink-main)]"
              >
                <Scissors className="h-3.5 w-3.5 text-[#9874B8]" />
                SVG Corte
              </button>
            </div>
          </div>
        </div>

        {/* Right: Automated Preflight Report + Visual Inspection */}
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#E9DDF2] bg-[var(--surface-card)] p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-main)]">
                  <FileCheck2 className="h-4 w-4 text-[#9874B8]" />
                  Pré-Verificação Gráfica Automática (Preflight)
                </h3>
                <p className="text-xs text-[var(--ink-muted)]">
                  Dimensão final com sangria: {product.widthMm + bleedMm * 2} × {product.heightMm + bleedMm * 2} mm (
                  {preflight.targetPixels.width} × {preflight.targetPixels.height} px a {dpi} DPI)
                </p>
              </div>
              <div className="text-right">
                <span
                  className={`inline-block rounded-xl px-3 py-1 text-xs font-bold ${
                    preflight.ready
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                  }`}
                >
                  Nota Técnica: {preflight.score}/100
                </span>
              </div>
            </div>

            <div className="space-y-2">
              {preflight.items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start gap-2.5 rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)]/70 px-3.5 py-2.5 text-xs"
                >
                  {item.status === 'ok' ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  ) : item.status === 'warning' ? (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                  )}
                  <div>
                    <p className="font-semibold text-[var(--ink-main)]">{item.label}</p>
                    <p className="text-[11px] text-[var(--ink-muted)]">{item.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Side-by-side preview of Print File vs Mockup */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#E9DDF2] bg-[var(--surface-card)] p-4">
              <p className="mb-2 text-xs font-semibold text-[var(--ink-main)]">
                Arquivo de Impressão {mirrorEnabled ? '(Espelhado)' : '(Direto)'}
              </p>
              <div className="flex h-48 items-center justify-center overflow-hidden rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)] p-3">
                {activeArtworkUrl ? (
                  <img
                    src={activeArtworkUrl}
                    alt="Arte de impressão"
                    className={`max-h-full max-w-full rounded object-contain shadow ${
                      mirrorEnabled ? '-scale-x-100' : ''
                    }`}
                  />
                ) : (
                  <span className="text-xs text-[var(--ink-muted)]">Nenhuma arte carregada</span>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-[#E9DDF2] bg-[var(--surface-card)] p-4">
              <p className="mb-2 text-xs font-semibold text-[var(--ink-main)]">Mockup de Apresentação</p>
              <div className="flex h-48 items-center justify-center overflow-hidden rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)] p-3">
                {mockupPreviewUrl ? (
                  <img
                    src={mockupPreviewUrl}
                    alt="Mockup de apresentação"
                    className="max-h-full max-w-full rounded object-contain shadow"
                  />
                ) : (
                  <span className="text-xs text-[var(--ink-muted)]">
                    Gere na aba Mockups 3D para anexar aqui
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
