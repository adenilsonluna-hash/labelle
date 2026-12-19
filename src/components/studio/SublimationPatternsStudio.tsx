import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  FlipHorizontal2,
  Layers,
  Palette,
  Save,
  Sparkles,
  Upload,
} from 'lucide-react';
import type { MockupProductSpec } from '../../types';
import { exportProductionAsset } from '../../lib/studioPdfExporter';

interface SublimationPatternsStudioProps {
  products: MockupProductSpec[];
  adminToken: string | null;
  freeModeOnly: boolean;
  allowPaidWithConfirm: boolean;
  onApplyToMockup3D: (artworkDataUrl: string, productId: string) => void;
  onSendToProduction: (artworkDataUrl: string, productId: string, mirrored: boolean) => void;
  onSaveProject: (title: string, previewUrl: string, snapshotJson: string) => void;
  onNotify: (msg: string) => void;
}

type PatternStyleId = 'floral-lilas' | 'poa-delicado' | 'aquarela-champagne' | 'infantil-estrelas' | 'monograma-chic' | 'listras-boutique';

const PATTERN_STYLES: Array<{ id: PatternStyleId; label: string }> = [
  { id: 'floral-lilas', label: 'Botânico Lavanda' },
  { id: 'poa-delicado', label: 'Poá Delicado' },
  { id: 'aquarela-champagne', label: 'Aquarela Champagne' },
  { id: 'infantil-estrelas', label: 'Infantil Estrelinhas' },
  { id: 'monograma-chic', label: 'Monograma Geométrico' },
  { id: 'listras-boutique', label: 'Listras Boutique' },
];

const COLOR_VARIANTS = [
  { name: 'LA’BELLE Lilás', bg: '#F5EFF9', primary: '#9874B8', accent: '#D8C2A0', text: '#39343D' },
  { name: 'Champagne & Seda', bg: '#FBF7F1', primary: '#C6A678', accent: '#9874B8', text: '#39343D' },
  { name: 'Rosa Encanto', bg: '#FDF3F7', primary: '#C97A9E', accent: '#D8C2A0', text: '#422C36' },
  { name: 'Azul Bebê Suave', bg: '#F2F7FC', primary: '#6C92B8', accent: '#D8C2A0', text: '#2C3847' },
  { name: 'Noite Lavanda', bg: '#2B2233', primary: '#B794D8', accent: '#D8C2A0', text: '#FFFFFF' },
];

export const SublimationPatternsStudio: React.FC<SublimationPatternsStudioProps> = ({
  products,
  adminToken,
  freeModeOnly,
  allowPaidWithConfirm,
  onApplyToMockup3D,
  onSendToProduction,
  onSaveProject,
  onNotify,
}) => {
  const sublimationProducts = useMemo(
    () => products.filter((p) => p.mirrorForPrint),
    [products]
  );

  const [selectedProdId, setSelectedProdId] = useState(sublimationProducts[0]?.id || 'caneca-branca-325');
  const [patternStyle, setPatternStyle] = useState<PatternStyleId>('floral-lilas');
  const [bgColor, setBgColor] = useState('#F5EFF9');
  const [primaryColor, setPrimaryColor] = useState('#9874B8');
  const [accentColor, setAccentColor] = useState('#D8C2A0');
  const [textColor, setTextColor] = useState('#39343D');
  const [centerTitle, setCenterTitle] = useState('Feito Especialmente Para Você');
  const [centerName, setCenterName] = useState('LA’BELLE');
  const [uploadedOverlay, setUploadedOverlay] = useState<string | null>(null);
  const [mirrorPreview, setMirrorPreview] = useState(true);
  const [showGuides, setShowGuides] = useState(true);

  // AI prompt assist inside Sublimation
  const [aiPrompt, setAiPrompt] = useState('');
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const uploadRef = useRef<HTMLInputElement | null>(null);

  const product = useMemo(
    () => sublimationProducts.find((p) => p.id === selectedProdId) || sublimationProducts[0] || products[0],
    [sublimationProducts, selectedProdId, products]
  );

  // Draw live sublimation sheet at exact product aspect ratio
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ratio = product.widthMm / Math.max(1, product.heightMm);
    const w = ratio >= 1 ? 1200 : Math.round(900 * ratio);
    const h = ratio >= 1 ? Math.round(1200 / ratio) : 900;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;

    const renderBase = (overlayImg: HTMLImageElement | null) => {
      ctx.save();
      ctx.clearRect(0, 0, w, h);

      if (mirrorPreview) {
        ctx.translate(w, 0);
        ctx.scale(-1, 1);
      }

      // Base fill
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, w, h);

      // Seamless pattern layer
      if (patternStyle === 'poa-delicado') {
        ctx.fillStyle = `${primaryColor}33`;
        const step = 64;
        for (let y = 24; y < h; y += step) {
          for (let x = 24; x < w; x += step) {
            ctx.beginPath();
            ctx.arc(x + ((y / step) % 2 === 0 ? 0 : step / 2), y, 10, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else if (patternStyle === 'listras-boutique') {
        ctx.fillStyle = `${primaryColor}22`;
        for (let x = 0; x < w; x += 68) {
          ctx.fillRect(x, 0, 26, h);
        }
      } else if (patternStyle === 'aquarela-champagne') {
        const g1 = ctx.createRadialGradient(w * 0.2, h * 0.25, 20, w * 0.2, h * 0.25, Math.max(w, h) * 0.45);
        g1.addColorStop(0, `${primaryColor}55`);
        g1.addColorStop(1, 'transparent');
        ctx.fillStyle = g1;
        ctx.fillRect(0, 0, w, h);

        const g2 = ctx.createRadialGradient(w * 0.82, h * 0.72, 20, w * 0.82, h * 0.72, Math.max(w, h) * 0.48);
        g2.addColorStop(0, `${accentColor}66`);
        g2.addColorStop(1, 'transparent');
        ctx.fillStyle = g2;
        ctx.fillRect(0, 0, w, h);
      } else if (patternStyle === 'infantil-estrelas') {
        for (let i = 0; i < 42; i++) {
          const sx = ((i * 197) % (w - 60)) + 30;
          const sy = ((i * 131) % (h - 60)) + 30;
          const r = 8 + (i % 4) * 5;
          ctx.fillStyle = i % 2 === 0 ? `${primaryColor}48` : `${accentColor}77`;
          ctx.beginPath();
          for (let p = 0; p < 5; p++) {
            const ang = (p * 4 * Math.PI) / 5 - Math.PI / 2;
            const px = sx + Math.cos(ang) * r;
            const py = sy + Math.sin(ang) * r;
            if (p === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
        }
      } else if (patternStyle === 'monograma-chic') {
        ctx.strokeStyle = `${accentColor}66`;
        ctx.lineWidth = 2;
        const size = 90;
        for (let y = 0; y < h + size; y += size) {
          for (let x = 0; x < w + size; x += size) {
            ctx.beginPath();
            ctx.moveTo(x, y - size / 2);
            ctx.lineTo(x + size / 2, y);
            ctx.lineTo(x, y + size / 2);
            ctx.lineTo(x - size / 2, y);
            ctx.closePath();
            ctx.stroke();
          }
        }
      } else {
        // floral-lilas soft organic petals
        for (let i = 0; i < 24; i++) {
          const fx = ((i * 223) % (w - 40)) + 20;
          const fy = ((i * 149) % (h - 40)) + 20;
          ctx.fillStyle = i % 2 === 0 ? `${primaryColor}2E` : `${accentColor}38`;
          for (let k = 0; k < 5; k++) {
            const a = (k * Math.PI * 2) / 5;
            ctx.beginPath();
            ctx.ellipse(fx + Math.cos(a) * 18, fy + Math.sin(a) * 18, 16, 9, a, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Optional uploaded artwork or AI background image
      if (overlayImg) {
        const sc = Math.max(w / overlayImg.naturalWidth, h / overlayImg.naturalHeight);
        const dw = overlayImg.naturalWidth * sc;
        const dh = overlayImg.naturalHeight * sc;
        ctx.drawImage(overlayImg, (w - dw) / 2, (h - dh) / 2, dw, dh);
      }

      // Center personalization emblem
      const cardW = Math.min(w * 0.56, 620);
      const cardH = Math.min(h * 0.62, 340);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
      ctx.beginPath();
      ctx.roundRect((w - cardW) / 2, (h - cardH) / 2, cardW, cardH, 28);
      ctx.fill();
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = primaryColor;
      ctx.font = `700 ${Math.round(Math.min(cardW, cardH) * 0.24)}px Georgia, serif`;
      ctx.fillText(centerName || 'LA’BELLE', w / 2, h / 2 - cardH * 0.1);

      ctx.fillStyle = textColor;
      ctx.font = `500 ${Math.round(Math.min(cardW, cardH) * 0.1)}px Inter, sans-serif`;
      ctx.fillText(centerTitle.slice(0, 40), w / 2, h / 2 + cardH * 0.18);

      ctx.restore();

      // Technical guides (never mirrored text, only visual preview overlay)
      if (showGuides) {
        const bleedPx = Math.round((product.bleedMm / product.widthMm) * w);
        const safePx = Math.round(((product.bleedMm + product.safeMarginMm) / product.widthMm) * w);
        ctx.strokeStyle = '#E11D48';
        ctx.setLineDash([8, 6]);
        ctx.lineWidth = 2;
        ctx.strokeRect(bleedPx, bleedPx, w - bleedPx * 2, h - bleedPx * 2);

        ctx.strokeStyle = '#0EA5E9';
        ctx.setLineDash([4, 4]);
        ctx.strokeRect(safePx, safePx, w - safePx * 2, h - safePx * 2);
        ctx.setLineDash([]);
      }
    };

    if (uploadedOverlay) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => renderBase(img);
      img.onerror = () => renderBase(null);
      img.src = uploadedOverlay;
    } else {
      renderBase(null);
    }
  }, [
    product,
    patternStyle,
    bgColor,
    primaryColor,
    accentColor,
    textColor,
    centerTitle,
    centerName,
    uploadedOverlay,
    mirrorPreview,
    showGuides,
  ]);

  const getCleanUnmirroredDataUrl = (): string => {
    const canvas = canvasRef.current;
    if (!canvas) return '';
    // Create clean copy without technical guides and without preview mirror (3D mockup needs unmirrored; print export applies mirror cleanly)
    const tmp = document.createElement('canvas');
    tmp.width = canvas.width;
    tmp.height = canvas.height;
    const tctx = tmp.getContext('2d')!;
    if (mirrorPreview) {
      tctx.translate(tmp.width, 0);
      tctx.scale(-1, 1);
    }
    tctx.drawImage(canvas, 0, 0);
    return tmp.toDataURL('image/png');
  };

  const handleUploadImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setUploadedOverlay(String(reader.result || ''));
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleAiSuggestArt = async () => {
    if (!aiPrompt.trim()) return;
    setIsGeneratingAi(true);
    try {
      const res = await fetch('/api/ai/creative-art', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(adminToken ? { Authorization: `Bearer ${adminToken}` } : {}),
        },
        body: JSON.stringify({
          command: `Crie título curto e frase encantadora para estampa sublimável de ${product.name} (${product.widthMm}x${product.heightMm}mm). Tema: ${aiPrompt}`,
          style: 'Boutique Lilás LA’BELLE',
          formatLabel: `${product.widthMm}x${product.heightMm}mm`,
          mode: 'layout',
          policy: { freeModeOnly, allowPaidWithConfirm },
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        onNotify(json.error || 'IA indisponível no momento.');
      } else if (json.direction) {
        setCenterName(json.direction.headline.slice(0, 26));
        setCenterTitle(json.direction.subheadline.slice(0, 42));
        onNotify(`Sugestão aplicada com ${json.modelName || 'IA gratuita'}!`);
      }
    } catch {
      onNotify('Não foi possível contatar a IA agora.');
    } finally {
      setIsGeneratingAi(false);
    }
  };

  const handleExport = async (format: 'png' | 'pdf' | 'svg') => {
    const cleanUrl = getCleanUnmirroredDataUrl();
    const fileName = await exportProductionAsset({
      artworkDataUrl: cleanUrl,
      product,
      format,
      dpi: product.recommendedDpi,
      bleedMm: product.bleedMm,
      mirrorHorizontal: mirrorPreview,
      includeCutMarks: true,
    });
    onNotify(`Arquivo de sublimação gerado: ${fileName}`);
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[340px_minmax(0,1fr)]">
      {/* Left: Sublimation Controls */}
      <div className="space-y-4 rounded-2xl border border-[#E9DDF2] bg-[var(--surface-card)] p-4">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-main)]">
            <Palette className="h-4 w-4 text-[#9874B8]" />
            Sublimação & Estampas Contínuas
          </h3>
          <p className="text-[11px] text-[var(--ink-muted)]">
            Gabaritos em medidas reais com espelhamento automático para prensa térmica.
          </p>
        </div>

        <label className="block text-xs font-medium text-[var(--ink-main)]">
          Gabarito de Produto Sublimável
          <select
            value={selectedProdId}
            onChange={(e) => setSelectedProdId(e.target.value)}
            className="mt-1 w-full rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)] px-3 py-2 text-xs"
          >
            {sublimationProducts.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.widthMm} × {p.heightMm} mm)
              </option>
            ))}
          </select>
        </label>

        <div>
          <p className="mb-1.5 text-xs font-medium text-[var(--ink-main)]">Padrão / Estampa Base</p>
          <div className="grid grid-cols-2 gap-1.5">
            {PATTERN_STYLES.map((ps) => (
              <button
                key={ps.id}
                type="button"
                onClick={() => setPatternStyle(ps.id)}
                className={`rounded-xl border px-2.5 py-2 text-left text-[11px] font-semibold transition ${
                  patternStyle === ps.id
                    ? 'border-[#9874B8] bg-[#F5EFF9] text-[#9874B8] dark:bg-[#9874B8]/20'
                    : 'border-[#E9DDF2] bg-[var(--surface-soft)] text-[var(--ink-main)]'
                }`}
              >
                {ps.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-1.5 text-xs font-medium text-[var(--ink-main)]">Variações de Cores</p>
          <div className="flex flex-wrap gap-1.5">
            {COLOR_VARIANTS.map((v) => (
              <button
                key={v.name}
                type="button"
                onClick={() => {
                  setBgColor(v.bg);
                  setPrimaryColor(v.primary);
                  setAccentColor(v.accent);
                  setTextColor(v.text);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E9DDF2] bg-[var(--surface-soft)] px-2 py-1 text-[11px] font-medium text-[var(--ink-main)] hover:border-[#9874B8]"
              >
                <span className="h-3 w-3 rounded-full border border-black/15" style={{ background: v.primary }} />
                {v.name}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="text-xs font-medium text-[var(--ink-main)]">
            Nome / Destaque
            <input
              type="text"
              value={centerName}
              onChange={(e) => setCenterName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)] px-2.5 py-1.5 text-xs"
            />
          </label>
          <label className="text-xs font-medium text-[var(--ink-main)]">
            Frase na Estampa
            <input
              type="text"
              value={centerTitle}
              onChange={(e) => setCenterTitle(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)] px-2.5 py-1.5 text-xs"
            />
          </label>
        </div>

        {/* Upload own art onto template */}
        <div className="flex gap-2">
          <input
            ref={uploadRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleUploadImage}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => uploadRef.current?.click()}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)] px-3 py-2 text-xs font-semibold text-[var(--ink-main)]"
          >
            <Upload className="h-3.5 w-3.5" />
            {uploadedOverlay ? 'Trocar Imagem Base' : 'Enviar Arte/Foto'}
          </button>
          {uploadedOverlay && (
            <button
              type="button"
              onClick={() => setUploadedOverlay(null)}
              className="rounded-xl border border-rose-200 px-2.5 py-2 text-xs text-rose-600"
            >
              Limpar
            </button>
          )}
        </div>

        {/* Free-first AI idea helper */}
        <div className="rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)]/80 p-3">
          <p className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold text-[#9874B8]">
            <Sparkles className="h-3.5 w-3.5" />
            Criar texto/tema com IA (Modo Gratuito prioritário)
          </p>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder="Ex: Dia das Mães floral delicado..."
              className="flex-1 rounded-lg border border-[#E9DDF2] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
            />
            <button
              type="button"
              disabled={isGeneratingAi}
              onClick={handleAiSuggestArt}
              className="rounded-lg bg-[#9874B8] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
            >
              {isGeneratingAi ? '...' : 'Gerar'}
            </button>
          </div>
        </div>
      </div>

      {/* Right: Live Sublimation Print Canvas + Mirror Toggle + Exports */}
      <div className="flex flex-col rounded-2xl border border-[#E9DDF2] bg-[var(--surface-card)] p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-semibold text-[var(--ink-main)]">{product.name}</h4>
            <p className="text-xs text-[var(--ink-muted)]">
              Dimensão real: {product.widthMm} × {product.heightMm} mm · Sangria {product.bleedMm} mm · Margem segura {product.safeMarginMm} mm
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setMirrorPreview((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                mirrorPreview
                  ? 'bg-[#9874B8] text-white'
                  : 'border border-[#E9DDF2] bg-[var(--surface-soft)] text-[var(--ink-main)]'
              }`}
            >
              <FlipHorizontal2 className="h-3.5 w-3.5" />
              {mirrorPreview ? 'Espelhado (Transfer)' : 'Normal'}
            </button>
            <label className="inline-flex items-center gap-1.5 rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)] px-3 py-1.5 text-xs font-medium text-[var(--ink-main)]">
              <input
                type="checkbox"
                checked={showGuides}
                onChange={(e) => setShowGuides(e.target.checked)}
              />
              Guias de Corte
            </label>
          </div>
        </div>

        <div className="flex flex-1 items-center justify-center rounded-2xl border border-[#E9DDF2] bg-[var(--surface-soft)] p-5">
          <canvas
            ref={canvasRef}
            className="max-h-[380px] max-w-full rounded-lg border border-black/10 bg-white shadow-md"
          />
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onApplyToMockup3D(getCleanUnmirroredDataUrl(), product.id)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#9874B8] px-3.5 py-2 text-xs font-semibold text-white hover:opacity-95"
            >
              <Layers className="h-3.5 w-3.5" />
              Aplicar no Mockup 3D
            </button>
            <button
              type="button"
              onClick={() => onSendToProduction(getCleanUnmirroredDataUrl(), product.id, mirrorPreview)}
              className="rounded-xl bg-[#39343D] px-3.5 py-2 text-xs font-semibold text-white"
            >
              Validar na Produção →
            </button>
            <button
              type="button"
              onClick={() =>
                onSaveProject(
                  `Estampa · ${product.name}`,
                  getCleanUnmirroredDataUrl(),
                  JSON.stringify({ selectedProdId, patternStyle, centerName, centerTitle, bgColor, primaryColor })
                )
              }
              className="inline-flex items-center gap-1 rounded-xl border border-[#E9DDF2] px-3 py-2 text-xs font-semibold text-[var(--ink-main)]"
            >
              <Save className="h-3.5 w-3.5" />
              Salvar
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => handleExport('png')}
              className="inline-flex items-center gap-1 rounded-xl border border-[#D8C2A0] bg-[var(--surface-soft)] px-3 py-2 text-xs font-semibold text-[var(--ink-main)]"
            >
              <Download className="h-3.5 w-3.5" />
              PNG 300 DPI
            </button>
            <button
              type="button"
              onClick={() => handleExport('pdf')}
              className="inline-flex items-center gap-1 rounded-xl border border-[#D8C2A0] bg-[var(--surface-soft)] px-3 py-2 text-xs font-semibold text-[var(--ink-main)]"
            >
              <Download className="h-3.5 w-3.5" />
              PDF Sublimação
            </button>
            <button
              type="button"
              onClick={() => handleExport('svg')}
              className="rounded-xl border border-[#E9DDF2] px-3 py-2 text-xs font-semibold text-[var(--ink-muted)]"
            >
              SVG Corte
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
