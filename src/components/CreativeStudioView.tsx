import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  Layers,
  Redo2,
  Save,
  Sparkles,
  Undo2,
  Wand2,
} from 'lucide-react';
import type {
  AiProviderStatus,
  AiUsageLog,
  ArtAsset,
  CanvasElement,
  CanvasState,
  OneClickCampaignPack,
  Product,
  StoreSettings,
} from '../types';
import {
  STUDIO_FORMATS,
  STUDIO_MATERIAL_TYPES,
  STUDIO_STYLES,
  buildOneClickFallbackCopy,
  createCanvasTemplate,
  createHistory,
  pushHistory,
  redoHistory,
  undoHistory,
} from '../lib/studioTemplates';
import { buildProductDirectUrl } from '../lib/catalogUtils';
import { apiFetch } from '../lib/apiClient';

interface CreativeStudioViewProps {
  settings: StoreSettings;
  products: Product[];
  providers: AiProviderStatus[];
  initialProductId?: string | null;
  initialArt?: ArtAsset | null;
  onSaveArt: (art: Omit<ArtAsset, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onRecordAiUsage: (entry: Omit<AiUsageLog, 'id' | 'createdAt'>) => Promise<void>;
}

const LAYER_LABELS: Record<string, string> = {
  'el-logo': 'Logo',
  'el-photo': 'Foto',
  'el-title': 'Título',
  'el-sub': 'Subtítulo',
  'el-price': 'Preço',
  'el-cta': 'Chamada',
};

function drawCanvasToElement(
  canvas: HTMLCanvasElement,
  state: CanvasState,
  loadedImages: Record<string, HTMLImageElement>,
  selectedElementId?: string | null
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  canvas.width = state.width;
  canvas.height = state.height;

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, state.width, state.height);
  grad.addColorStop(0, state.backgroundColor);
  grad.addColorStop(1, state.backgroundGradientTo);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, state.width, state.height);

  // Subtle editorial border frame
  const inset = Math.round(Math.min(state.width, state.height) * 0.025);
  ctx.strokeStyle = state.accentColor + '33';
  ctx.lineWidth = 3;
  ctx.strokeRect(inset, inset, state.width - inset * 2, state.height - inset * 2);

  // Delicate corner accents
  ctx.fillStyle = state.accentColor + '18';
  ctx.beginPath();
  ctx.arc(state.width * 0.92, state.height * 0.08, Math.min(state.width, state.height) * 0.16, 0, Math.PI * 2);
  ctx.fill();

  for (const el of state.elements) {
    ctx.save();
    ctx.globalAlpha = el.opacity ?? 1;

    if (el.type === 'image' && el.imageUrl) {
      const img = loadedImages[el.imageUrl];
      const r = 24;
      ctx.beginPath();
      ctx.moveTo(el.x + r, el.y);
      ctx.lineTo(el.x + el.width - r, el.y);
      ctx.quadraticCurveTo(el.x + el.width, el.y, el.x + el.width, el.y + r);
      ctx.lineTo(el.x + el.width, el.y + el.height - r);
      ctx.quadraticCurveTo(el.x + el.width, el.y + el.height, el.x + el.width - r, el.y + el.height);
      ctx.lineTo(el.x + r, el.y + el.height);
      ctx.quadraticCurveTo(el.x, el.y + el.height, el.x, el.y + el.height - r);
      ctx.lineTo(el.x, el.y + r);
      ctx.quadraticCurveTo(el.x, el.y, el.x + r, el.y);
      ctx.closePath();
      ctx.clip();

      if (img && img.complete && img.naturalWidth > 0) {
        const scale = Math.max(el.width / img.naturalWidth, el.height / img.naturalHeight);
        const dw = img.naturalWidth * scale;
        const dh = img.naturalHeight * scale;
        const dx = el.x + (el.width - dw) / 2;
        const dy = el.y + (el.height - dh) / 2;
        ctx.drawImage(img, dx, dy, dw, dh);
      } else {
        ctx.fillStyle = '#EFE8FA';
        ctx.fillRect(el.x, el.y, el.width, el.height);
      }
      ctx.restore();
      continue;
    }

    if (el.type === 'badge') {
      const r = 18;
      ctx.fillStyle = el.bgColor || state.accentColor;
      ctx.beginPath();
      ctx.roundRect(el.x, el.y, el.width, el.height, r);
      ctx.fill();
      ctx.fillStyle = el.color || '#FFFFFF';
      ctx.font = `600 ${el.fontSize || 30}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(el.text || '', el.x + el.width / 2, el.y + el.height / 2, el.width - 24);
      ctx.restore();
      continue;
    }

    if (el.type === 'logo' && el.imageUrl && loadedImages[el.imageUrl]?.complete) {
      const logoImg = loadedImages[el.imageUrl];
      const scale = Math.min(el.width / logoImg.naturalWidth, el.height / logoImg.naturalHeight);
      const dw = logoImg.naturalWidth * scale;
      const dh = logoImg.naturalHeight * scale;
      const dx = el.align === 'left' ? el.x : el.x + (el.width - dw) / 2;
      const dy = el.y + (el.height - dh) / 2;
      ctx.drawImage(logoImg, dx, dy, dw, dh);
      ctx.restore();
      continue;
    }

    const family =
      el.fontFamily === 'serif'
        ? '"Cormorant Garamond", Georgia, serif'
        : el.fontFamily === 'mono'
        ? '"JetBrains Mono", monospace'
        : '"Plus Jakarta Sans", sans-serif';
    const weight = el.fontWeight === 'bold' ? '700' : '500';
    const size = el.fontSize || 32;
    ctx.fillStyle = el.color || '#261F30';
    ctx.font = `${weight} ${size}px ${family}`;
    ctx.textAlign = el.align || 'center';
    ctx.textBaseline = 'top';

    const words = (el.text || '').split(/\s+/);
    const lines: string[] = [];
    let currentLine = '';
    for (const word of words) {
      const test = currentLine ? `${currentLine} ${word}` : word;
      if (ctx.measureText(test).width > el.width && currentLine) {
        lines.push(currentLine);
        currentLine = word;
      } else {
        currentLine = test;
      }
    }
    if (currentLine) lines.push(currentLine);

    const anchorX =
      el.align === 'left' ? el.x : el.align === 'right' ? el.x + el.width : el.x + el.width / 2;
    const lineHeight = Math.round(size * 1.18);
    lines.slice(0, 3).forEach((line, i) => {
      ctx.fillText(line, anchorX, el.y + i * lineHeight, el.width);
    });

    ctx.restore();
  }

  // Subtle interactive selection indicator (excluded on export)
  if (selectedElementId) {
    const sel = state.elements.find((e) => e.id === selectedElementId);
    if (sel) {
      ctx.save();
      ctx.strokeStyle = '#9663D6';
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 6]);
      ctx.strokeRect(sel.x - 6, sel.y - 6, sel.width + 12, sel.height + 12);
      ctx.restore();
    }
  }
}

export const CreativeStudioView: React.FC<CreativeStudioViewProps> = ({
  settings,
  products,
  providers,
  initialProductId,
  initialArt,
  onSaveArt,
  onRecordAiUsage,
}) => {
  const [selectedProductId, setSelectedProductId] = useState<string>(
    initialProductId || initialArt?.productId || products[0]?.id || ''
  );
  const [materialType, setMaterialType] = useState<string>(STUDIO_MATERIAL_TYPES[0]);
  const [style, setStyle] = useState<string>(initialArt?.style || 'Elegante');
  const [formatId, setFormatId] = useState<string>('ig-square');
  const [customW, setCustomW] = useState(1080);
  const [customH, setCustomH] = useState(1080);
  const [command, setCommand] = useState('');
  const [aiImageModel, setAiImageModel] = useState<string>('auto');
  const [generatedCaption, setGeneratedCaption] = useState(initialArt?.caption || '');
  const [generatedWhatsappMsg, setGeneratedWhatsappMsg] = useState('');
  const [selectedElementId, setSelectedElementId] = useState<string>('el-title');

  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [needsPaidConfirm, setNeedsPaidConfirm] = useState(false);
  const [campaignPack, setCampaignPack] = useState<OneClickCampaignPack | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageCacheRef = useRef<Record<string, HTMLImageElement>>({});
  const dragRef = useRef<{
    elementId: string;
    offsetX: number;
    offsetY: number;
    draftState: CanvasState | null;
  } | null>(null);
  const [imageTick, setImageTick] = useState(0);
  const [dragPreview, setDragPreview] = useState<CanvasState | null>(null);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) ?? null,
    [products, selectedProductId]
  );

  const currentFormat = useMemo(() => {
    const found = STUDIO_FORMATS.find((f) => f.id === formatId) ?? STUDIO_FORMATS[0];
    if (found.id === 'custom') {
      return { ...found, width: customW, height: customH };
    }
    return found;
  }, [formatId, customW, customH]);

  const initialCanvas: CanvasState = useMemo(() => {
    if (initialArt?.canvasStateJson) {
      try {
        return JSON.parse(initialArt.canvasStateJson) as CanvasState;
      } catch {
        // fallback below
      }
    }
    return createCanvasTemplate({
      format: STUDIO_FORMATS[0],
      style: initialArt?.style || 'Elegante',
      product: products.find((p) => p.id === (initialProductId || products[0]?.id)) ?? null,
      settings,
    });
  }, [initialArt, initialProductId, products, settings]);

  const [history, setHistory] = useState(() => createHistory<CanvasState>(initialCanvas));
  const canvasState = dragPreview ?? history.present;

  const imageCapableModels = useMemo(
    () =>
      providers
        .filter((p) => p.connected && p.enabled)
        .flatMap((p) => p.models)
        .filter((m) => m.capabilities.includes('image_gen') || m.capabilities.includes('image_edit')),
    [providers]
  );

  // Preload images referenced on canvas
  useEffect(() => {
    const urls = canvasState.elements
      .map((e) => e.imageUrl)
      .filter((u): u is string => Boolean(u));

    for (const url of urls) {
      if (!imageCacheRef.current[url]) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => setImageTick((t) => t + 1);
        img.src = url;
        imageCacheRef.current[url] = img;
      }
    }
  }, [canvasState]);

  // Draw canvas whenever state, selection, or loaded images change
  useEffect(() => {
    if (canvasRef.current) {
      drawCanvasToElement(canvasRef.current, canvasState, imageCacheRef.current, selectedElementId);
    }
  }, [canvasState, imageTick, selectedElementId]);

  const commitCanvas = (next: CanvasState) => {
    setHistory((h) => pushHistory(h, next));
  };

  // Direct Canvas Pointer Drag-and-Drop
  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvasState.width / rect.width;
    const scaleY = canvasState.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getCanvasPoint(e);
    if (!pt) return;
    // Hit test from top layer to bottom
    const hit = [...canvasState.elements]
      .reverse()
      .find(
        (el) =>
          pt.x >= el.x - 10 &&
          pt.x <= el.x + el.width + 10 &&
          pt.y >= el.y - 10 &&
          pt.y <= el.y + el.height + 10
      );
    if (!hit) return;
    setSelectedElementId(hit.id);
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      elementId: hit.id,
      offsetX: pt.x - hit.x,
      offsetY: pt.y - hit.y,
      draftState: null,
    };
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current) return;
    const pt = getCanvasPoint(e);
    if (!pt) return;
    const { elementId, offsetX, offsetY } = dragRef.current;
    const nextX = Math.round(pt.x - offsetX);
    const nextY = Math.round(pt.y - offsetY);
    const nextState: CanvasState = {
      ...history.present,
      elements: history.present.elements.map((el) =>
        el.id === elementId ? { ...el, x: nextX, y: nextY } : el
      ),
    };
    dragRef.current.draftState = nextState;
    setDragPreview(nextState);
  };

  const handleCanvasPointerUp = () => {
    if (!dragRef.current) return;
    const finalState = dragRef.current.draftState;
    dragRef.current = null;
    setDragPreview(null);
    if (finalState) {
      commitCanvas(finalState);
    }
  };

  const applyArtThemePreset = (preset: 'light' | 'dark') => {
    if (preset === 'dark') {
      commitCanvas({
        ...canvasState,
        backgroundColor: '#140F1D',
        backgroundGradientTo: '#26193B',
        accentColor: '#9663D6',
        elements: canvasState.elements.map((el) => {
          if (el.id === 'el-logo') return { ...el, color: '#D3B8FA' };
          if (el.id === 'el-title') return { ...el, color: '#F5F1FA' };
          if (el.id === 'el-sub') return { ...el, color: '#C8BDDB' };
          if (el.id === 'el-cta') return { ...el, color: '#DFC4FF' };
          if (el.type === 'badge') return { ...el, bgColor: '#824EC2', color: '#FFFFFF' };
          return el;
        }),
      });
    } else {
      commitCanvas({
        ...canvasState,
        backgroundColor: '#FFFFFF',
        backgroundGradientTo: '#F3ECFA',
        accentColor: '#6D3B9E',
        elements: canvasState.elements.map((el) => {
          if (el.id === 'el-logo') return { ...el, color: '#572D82' };
          if (el.id === 'el-title') return { ...el, color: '#261F30' };
          if (el.id === 'el-sub') return { ...el, color: '#5B506B' };
          if (el.id === 'el-cta') return { ...el, color: '#572D82' };
          if (el.type === 'badge') return { ...el, bgColor: '#6D3B9E', color: '#FFFFFF' };
          return el;
        }),
      });
    }
  };

  const applyProductAndFormat = (prod: Product | null, fmtId: string, st: string) => {
    const baseFmt = STUDIO_FORMATS.find((f) => f.id === fmtId) ?? STUDIO_FORMATS[0];
    const fmt = baseFmt.id === 'custom' ? { ...baseFmt, width: customW, height: customH } : baseFmt;
    commitCanvas(
      createCanvasTemplate({
        format: fmt,
        style: st,
        product: prod,
        settings,
      })
    );
  };

  const selectedElement = canvasState.elements.find((e) => e.id === selectedElementId) ?? null;

  const updateSelectedElement = (patch: Partial<CanvasElement>) => {
    if (!selectedElement) return;
    commitCanvas({
      ...canvasState,
      elements: canvasState.elements.map((el) =>
        el.id === selectedElement.id ? { ...el, ...patch } : el
      ),
    });
  };

  // Generate AI Creative Art (Free Mode Layout Direction OR Connected Image Model)
  const handleGenerateWithAi = async (mode: 'layout' | 'raster', paidConfirmed = false) => {
    setBusy(true);
    setErrorMessage('');
    setStatusMessage('');
    setNeedsPaidConfirm(false);

    try {
      const res = await apiFetch('/api/ai/creative-art', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          command: command || `${materialType} estilo ${style} para ${selectedProduct?.name || 'LA’BELLE'}`,
          style,
          formatLabel: currentFormat.label,
          product: selectedProduct
            ? {
                name: selectedProduct.name,
                category: selectedProduct.category,
                price: selectedProduct.price,
                promoPrice: selectedProduct.promoPrice,
                productionTime: selectedProduct.productionTime,
                description: selectedProduct.description,
              }
            : undefined,
          mode,
          preferredModelId: mode === 'raster' ? aiImageModel : 'auto',
          policy: {
            freeModeOnly: settings.freeModeOnly,
            allowPaidWithConfirm: settings.allowPaidWithConfirm,
            paidConfirmedByUser: paidConfirmed,
            dailyUsageCount: 0,
            dailyLimit: settings.dailyAiLimit,
            monthlyUsageCount: 0,
            monthlyLimit: settings.monthlyAiLimit,
          },
        }),
      });

      const data = (await res.json()) as {
        mode?: 'layout' | 'raster';
        direction?: {
          headline: string;
          subheadline: string;
          cta: string;
          instagramCaption: string;
          whatsappMessage: string;
        };
        generatedImageDataUrl?: string;
        providerUsed?: string;
        modelUsed?: string;
        modelName?: string;
        tier?: 'gratuito' | 'premium' | 'local';
        estimatedCostUsd?: number;
        error?: string;
        requiresPaidConfirmation?: boolean;
      };

      if (!res.ok) {
        if (data.requiresPaidConfirmation) setNeedsPaidConfirm(true);
        setErrorMessage(data.error || 'Não foi possível gerar a arte.');
        return;
      }

      if (data.mode === 'raster' && data.generatedImageDataUrl) {
        commitCanvas(
          createCanvasTemplate({
            format: currentFormat,
            style,
            product: selectedProduct,
            settings,
            customImageUrl: data.generatedImageDataUrl,
          })
        );
        setStatusMessage(`Imagem gerada com ${data.modelName || data.modelUsed} e aplicada ao editor.`);
      } else if (data.direction) {
        commitCanvas(
          createCanvasTemplate({
            format: currentFormat,
            style,
            product: selectedProduct,
            headline: data.direction.headline,
            subheadline: data.direction.subheadline,
            ctaText: data.direction.cta,
            settings,
          })
        );
        setGeneratedCaption(data.direction.instagramCaption);
        setGeneratedWhatsappMsg(data.direction.whatsappMessage);
        setStatusMessage(`Arte composta gratuitamente com ${data.modelName || data.modelUsed}.`);
      }

      await onRecordAiUsage({
        provider: data.providerUsed || 'google',
        model: data.modelUsed || 'gemini-4-hydrogen',
        tier: data.tier || 'gratuito',
        taskType: mode === 'raster' ? 'Geração de imagem IA' : 'Direção criativa Estúdio',
        estimatedCostUsd: data.estimatedCostUsd || 0,
        status: 'sucesso',
        summary: `${materialType} · ${selectedProduct?.name || 'LA’BELLE'}`,
      });
    } catch {
      setErrorMessage('Erro de comunicação com o servidor de criação.');
    } finally {
      setBusy(false);
    }
  };

  // Section 7: CRIAR CAMPANHA COMPLETA (1-click 7 deliverables)
  const handleOneClickCampaign = async () => {
    if (!selectedProduct) {
      setErrorMessage('Selecione um produto cadastrado para criar a campanha completa.');
      return;
    }
    setBusy(true);
    setErrorMessage('');
    setStatusMessage('');

    const baseUrl = typeof window !== 'undefined' ? window.location.origin : '';
    const fallback = buildOneClickFallbackCopy(selectedProduct, settings, baseUrl);

    let headline = selectedProduct.name;
    let subheadline = `${selectedProduct.category} · ${selectedProduct.productionTime}`;
    let cta = 'Encomende pelo WhatsApp LA’BELLE';
    let caption = fallback.commercialCaption;
    let waMsg = fallback.broadcastMessage;
    let providerUsed = 'google';
    let modelUsed = 'gemini-4-hydrogen';

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 12000);
    try {
      const res = await apiFetch('/api/ai/creative-art', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          command: `Crie campanha completa multiformato estilo ${style} para ${selectedProduct.name}`,
          style,
          formatLabel: 'Campanha Completa 4 formatos',
          product: {
            name: selectedProduct.name,
            category: selectedProduct.category,
            price: selectedProduct.price,
            promoPrice: selectedProduct.promoPrice,
            productionTime: selectedProduct.productionTime,
            description: selectedProduct.description,
          },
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
      window.clearTimeout(timer);
      if (res.ok) {
        const data = (await res.json()) as {
          direction?: {
            headline: string;
            subheadline: string;
            cta: string;
            instagramCaption: string;
            whatsappMessage: string;
          };
          providerUsed?: string;
          modelUsed?: string;
          tier?: 'gratuito' | 'premium' | 'local';
        };
        if (data.direction) {
          headline = data.direction.headline || headline;
          subheadline = data.direction.subheadline || subheadline;
          cta = data.direction.cta || cta;
          caption = `${data.direction.instagramCaption}\n\nLink do produto: ${fallback.link}`;
          waMsg = `${data.direction.whatsappMessage}\n\nLink: ${fallback.link}`;
        }
        providerUsed = data.providerUsed || providerUsed;
        modelUsed = data.modelUsed || modelUsed;
        await onRecordAiUsage({
          provider: providerUsed,
          model: modelUsed,
          tier: data.tier || 'gratuito',
          taskType: 'Campanha Completa 1 Clique',
          estimatedCostUsd: 0,
          status: 'sucesso',
          summary: selectedProduct.name,
        });
      }
    } catch {
      window.clearTimeout(timer);
      // Fallback copy remains intact
    } finally {
      const igPost = createCanvasTemplate({
        format: STUDIO_FORMATS[0],
        style,
        product: selectedProduct,
        headline,
        subheadline,
        ctaText: cta,
        settings,
      });
      const igStory = createCanvasTemplate({
        format: STUDIO_FORMATS[2],
        style,
        product: selectedProduct,
        headline,
        subheadline,
        ctaText: cta,
        settings,
      });
      const waStatus = createCanvasTemplate({
        format: STUDIO_FORMATS[2],
        style: 'Promocional',
        product: selectedProduct,
        headline,
        subheadline,
        ctaText: 'Chame no WhatsApp para encomendar',
        settings,
      });
      const fbPost = createCanvasTemplate({
        format: STUDIO_FORMATS[3],
        style,
        product: selectedProduct,
        headline,
        subheadline,
        ctaText: cta,
        settings,
      });

      setCampaignPack({
        productId: selectedProduct.id,
        productName: selectedProduct.name,
        productLink: buildProductDirectUrl(baseUrl, selectedProduct),
        instagramPost: igPost,
        instagramStory: igStory,
        whatsappStatus: waStatus,
        facebookPost: fbPost,
        commercialCaption: caption,
        broadcastMessage: waMsg,
        providerUsed,
        modelUsed,
      });
      commitCanvas(igPost);
      setGeneratedCaption(caption);
      setGeneratedWhatsappMsg(waMsg);
      setStatusMessage('Campanha completa gerada com 7 materiais prontos para aprovação!');
      setBusy(false);
    }
  };

  const handleExport = (mime: 'image/png' | 'image/jpeg') => {
    if (!canvasRef.current) return;
    // Render clean frame without dashed selection box for export
    drawCanvasToElement(canvasRef.current, canvasState, imageCacheRef.current, null);
    const dataUrl = canvasRef.current.toDataURL(mime, 0.94);
    drawCanvasToElement(canvasRef.current, canvasState, imageCacheRef.current, selectedElementId);
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `labelle-${(selectedProduct?.slug || 'arte').slice(0, 32)}.${
      mime === 'image/png' ? 'png' : 'jpg'
    }`;
    link.click();
  };

  const handleSaveToLibrary = async () => {
    if (!canvasRef.current) return;
    setBusy(true);
    setStatusMessage('');
    try {
      drawCanvasToElement(canvasRef.current, canvasState, imageCacheRef.current, null);
      const dataUrl = canvasRef.current.toDataURL('image/png');
      drawCanvasToElement(canvasRef.current, canvasState, imageCacheRef.current, selectedElementId);
      const uploadRes = await apiFetch('/api/storage/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dataUrl, prefix: 'arte' }),
      });
      const uploaded = (await uploadRes.json()) as { url?: string };
      const finalUrl = uploaded.url || selectedProduct?.images?.[0] || settings.coverImageUrl;

      await onSaveArt({
        title: `${materialType} · ${selectedProduct?.name || 'LA’BELLE'}`,
        productId: selectedProduct?.id,
        productName: selectedProduct?.name,
        format: `${canvasState.width} × ${canvasState.height}`,
        platform: currentFormat.platform,
        style: canvasState.style,
        aiModel: aiImageModel === 'auto' ? 'Gemini 4 Flash (Gratuito)' : aiImageModel,
        imageUrl: finalUrl,
        caption: generatedCaption,
        canvasStateJson: JSON.stringify(canvasState),
        version: initialArt ? initialArt.version + 1 : 1,
      });
      setStatusMessage('Arte salva na Biblioteca de Artes com histórico de versão!');
    } finally {
      setBusy(false);
    }
  };

  const handleSwapPhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      commitCanvas({
        ...canvasState,
        elements: canvasState.elements.map((el) =>
          el.type === 'image' ? { ...el, imageUrl: dataUrl } : el
        ),
      });
    };
    reader.readAsDataURL(file);
  };

  const copyText = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore
    }
    setCopiedField(label);
    setTimeout(() => setCopiedField(null), 1800);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-semibold text-ink">
            Estúdio Criativo LA’BELLE
          </h1>
          <p className="text-sm text-ink-secondary">
            Crie posts, stories, banners e campanhas completas. Arraste camadas direto na arte ou ajuste com precisão.
          </p>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={() => void handleOneClickCampaign()}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-brand text-white text-sm font-semibold hover:bg-brand-hover disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          <Sparkles className="w-4 h-4" />
          CRIAR CAMPANHA COMPLETA (1 CLIQUE)
        </button>
      </div>

      {statusMessage && (
        <div className="text-xs text-brand-ink bg-surface-soft border border-line-strong rounded-xl px-4 py-3">
          {statusMessage}
        </div>
      )}

      {errorMessage && (
        <div className="text-xs text-[#991B1B] dark:text-[#FCA5A5] bg-[#FEF2F2] dark:bg-[#3A161D] border border-[#FECACA] dark:border-[#7F1D1D] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <span>{errorMessage}</span>
          {needsPaidConfirm && (
            <button
              type="button"
              onClick={() => void handleGenerateWithAi('raster', true)}
              className="px-3 py-1 rounded-md bg-[#991B1B] text-white font-semibold"
            >
              Autorizar geração paga
            </button>
          )}
        </div>
      )}

      {/* 1-Click Campaign Approval Panel */}
      {campaignPack && (
        <section className="bg-surface border border-line-strong rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-editorial text-2xl font-semibold text-ink">
                Pacote de Campanha Pronto para Aprovação — {campaignPack.productName}
              </h2>
              <p className="text-xs text-ink-secondary">
                Gerado via {campaignPack.providerUsed} ({campaignPack.modelUsed}) · 7 materiais sincronizados com o produto
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCampaignPack(null)}
              className="text-xs text-ink-muted hover:text-ink"
            >
              Fechar resumo
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {(
              [
                { label: '1. Post Instagram (1080×1080)', state: campaignPack.instagramPost },
                { label: '2. Story Instagram (1080×1920)', state: campaignPack.instagramStory },
                { label: '3. Status WhatsApp (1080×1920)', state: campaignPack.whatsappStatus },
                { label: '4. Post Facebook (1200×630)', state: campaignPack.facebookPost },
              ] as const
            ).map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => commitCanvas(item.state)}
                className="text-left p-3 rounded-xl border border-line bg-surface-alt hover:border-brand text-xs font-medium text-ink"
              >
                {item.label}
                <span className="block text-[11px] text-brand-ink mt-1">Abrir no editor</span>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="p-3.5 rounded-xl bg-surface-alt border border-line space-y-2">
              <div className="flex items-center justify-between">
                <strong className="text-ink">5. Legenda Comercial</strong>
                <button
                  type="button"
                  onClick={() => void copyText('cap', campaignPack.commercialCaption)}
                  className="text-brand-ink inline-flex items-center gap-1"
                >
                  {copiedField === 'cap' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  Copiar
                </button>
              </div>
              <p className="text-ink-secondary whitespace-pre-wrap line-clamp-5">
                {campaignPack.commercialCaption}
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-surface-alt border border-line space-y-2">
              <div className="flex items-center justify-between">
                <strong className="text-ink">6. Mensagem WhatsApp</strong>
                <button
                  type="button"
                  onClick={() => void copyText('wa', campaignPack.broadcastMessage)}
                  className="text-brand-ink inline-flex items-center gap-1"
                >
                  {copiedField === 'wa' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  Copiar
                </button>
              </div>
              <p className="text-ink-secondary whitespace-pre-wrap line-clamp-5">
                {campaignPack.broadcastMessage}
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-surface-alt border border-line space-y-2">
              <div className="flex items-center justify-between">
                <strong className="text-ink">7. Link Direto do Produto</strong>
                <button
                  type="button"
                  onClick={() => void copyText('link', campaignPack.productLink)}
                  className="text-brand-ink inline-flex items-center gap-1"
                >
                  {copiedField === 'link' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  Copiar
                </button>
              </div>
              <p className="font-mono text-[11px] text-brand-ink break-all">
                {campaignPack.productLink}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Main Studio Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left Controls */}
        <div className="xl:col-span-4 bg-surface border border-line rounded-2xl p-5 space-y-4">
          <h2 className="font-editorial text-xl font-semibold text-ink">
            Criação por Comando &amp; Parâmetros
          </h2>

          <div>
            <label htmlFor="studio-product" className="block text-xs font-medium text-ink-secondary mb-1">
              Produto Oficial do Catálogo
            </label>
            <select
              id="studio-product"
              value={selectedProductId}
              onChange={(e) => {
                const pid = e.target.value;
                setSelectedProductId(pid);
                const prod = products.find((p) => p.id === pid) ?? null;
                applyProductAndFormat(prod, formatId, style);
              }}
              className="w-full px-3 py-2 text-sm border border-line-strong rounded-lg bg-surface text-ink"
            >
              <option value="">Sem produto específico (Institucional)</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.category})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="studio-material" className="block text-xs font-medium text-ink-secondary mb-1">
                Material
              </label>
              <select
                id="studio-material"
                value={materialType}
                onChange={(e) => setMaterialType(e.target.value)}
                className="w-full px-2.5 py-2 text-xs border border-line-strong rounded-lg bg-surface text-ink"
              >
                {STUDIO_MATERIAL_TYPES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="studio-style" className="block text-xs font-medium text-ink-secondary mb-1">
                Estilo Visual
              </label>
              <select
                id="studio-style"
                value={style}
                onChange={(e) => {
                  setStyle(e.target.value);
                  applyProductAndFormat(selectedProduct, formatId, e.target.value);
                }}
                className="w-full px-2.5 py-2 text-xs border border-line-strong rounded-lg bg-surface text-ink"
              >
                {STUDIO_STYLES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="studio-format" className="block text-xs font-medium text-ink-secondary mb-1">
              Formato de Exportação
            </label>
            <select
              id="studio-format"
              value={formatId}
              onChange={(e) => {
                setFormatId(e.target.value);
                applyProductAndFormat(selectedProduct, e.target.value, style);
              }}
              className="w-full px-3 py-2 text-xs border border-line-strong rounded-lg bg-surface text-ink"
            >
              {STUDIO_FORMATS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>

          {formatId === 'custom' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="custom-w" className="block text-xs text-ink-secondary mb-1">
                  Largura (px)
                </label>
                <input
                  id="custom-w"
                  type="number"
                  min={400}
                  max={2400}
                  value={customW}
                  onChange={(e) => setCustomW(Number(e.target.value) || 1080)}
                  className="w-full px-2.5 py-1.5 text-xs font-mono border border-line-strong rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="custom-h" className="block text-xs text-ink-secondary mb-1">
                  Altura (px)
                </label>
                <input
                  id="custom-h"
                  type="number"
                  min={400}
                  max={2400}
                  value={customH}
                  onChange={(e) => setCustomH(Number(e.target.value) || 1080)}
                  className="w-full px-2.5 py-1.5 text-xs font-mono border border-line-strong rounded-lg"
                />
              </div>
            </div>
          )}

          <div>
            <label htmlFor="studio-command" className="block text-xs font-semibold text-ink mb-1">
              DESCREVA A ARTE QUE VOCÊ DESEJA
            </label>
            <textarea
              id="studio-command"
              rows={3}
              value={command}
              onChange={(e) => setCommand(e.target.value)}
              placeholder="Ex.: Crie uma divulgação elegante para esta agenda escolar, com fundo lilás, preço em destaque e chamada para encomenda pelo WhatsApp."
              className="w-full px-3 py-2 text-xs border border-line-strong rounded-lg focus:outline-none focus:border-brand"
            />
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={() => void handleGenerateWithAi('layout')}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-brand text-white text-xs font-semibold hover:bg-brand-hover disabled:opacity-60"
          >
            <Wand2 className="w-4 h-4" />
            {busy ? 'Criando arte...' : 'Criar Composição + Legenda (IA Gratuita)'}
          </button>

          <div className="pt-3 border-t border-line-subtle space-y-2.5">
            <label htmlFor="studio-img-ai" className="block text-xs font-medium text-ink-secondary">
              Gerar Imagem Inédita com IA Conectada (somente modelos com imagem)
            </label>
            <select
              id="studio-img-ai"
              value={aiImageModel}
              onChange={(e) => setAiImageModel(e.target.value)}
              className="w-full px-2.5 py-2 text-xs border border-line-strong rounded-lg bg-surface text-ink"
            >
              <option value="auto">Automático (Gratuito prioritário)</option>
              {imageCapableModels.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.tier})
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleGenerateWithAi('raster')}
              className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl border border-line-strong text-xs font-semibold text-brand-ink hover:bg-surface-alt"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              Gerar Fundo / Fotografia com Modelo de Imagem
            </button>
          </div>
        </div>

        {/* Center Live Canvas Preview & Toolbar */}
        <div className="xl:col-span-5 bg-surface border border-line rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono tabular-nums text-xs text-ink-muted">
              {canvasState.width} × {canvasState.height} px · {canvasState.style}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => applyArtThemePreset('light')}
                className="px-2.5 py-1.5 rounded-lg border border-line text-[11px] font-medium text-ink-secondary hover:bg-surface-alt whitespace-nowrap"
              >
                Arte Clara
              </button>
              <button
                type="button"
                onClick={() => applyArtThemePreset('dark')}
                className="px-2.5 py-1.5 rounded-lg border border-line-strong bg-[#231836] text-[11px] font-medium text-[#DFC4FF] hover:bg-[#31214B] whitespace-nowrap"
              >
                Noite Lavanda
              </button>
              <button
                type="button"
                disabled={history.past.length === 0}
                onClick={() => setHistory((h) => undoHistory(h))}
                aria-label="Desfazer alteração no editor"
                title="Desfazer"
                className="p-2 rounded-lg border border-line text-ink-secondary hover:bg-surface-alt disabled:opacity-40"
              >
                <Undo2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={history.future.length === 0}
                onClick={() => setHistory((h) => redoHistory(h))}
                aria-label="Refazer alteração no editor"
                title="Refazer"
                className="p-2 rounded-lg border border-line text-ink-secondary hover:bg-surface-alt disabled:opacity-40"
              >
                <Redo2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="bg-surface-track rounded-xl p-4 flex flex-col items-center justify-center overflow-hidden gap-2">
            <canvas
              ref={canvasRef}
              data-testid="studio-canvas"
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={handleCanvasPointerUp}
              onPointerCancel={handleCanvasPointerUp}
              className="max-w-full max-h-[460px] w-auto h-auto rounded-lg shadow-sm bg-white cursor-grab active:cursor-grabbing touch-none"
            />
            <span className="text-[11px] text-ink-muted">
              Clique e arraste qualquer camada diretamente na arte para reposicionar
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => handleExport('image/png')}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-line-strong text-xs font-semibold text-brand-ink hover:bg-surface-alt whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              PNG
            </button>
            <button
              type="button"
              onClick={() => handleExport('image/jpeg')}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-line-strong text-xs font-semibold text-brand-ink hover:bg-surface-alt whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              JPG
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSaveToLibrary()}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-brand text-white text-xs font-semibold hover:bg-brand-hover whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5 shrink-0" />
              Salvar Arte
            </button>
          </div>
        </div>

        {/* Right Element Editor Panel */}
        <div className="xl:col-span-3 bg-surface border border-line rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-brand-kicker" />
            <h2 className="font-editorial text-xl font-semibold text-ink">Editor Visual</h2>
          </div>

          <div className="space-y-1">
            <p className="text-xs font-medium text-ink-secondary">Camadas da Arte</p>
            <div className="grid grid-cols-2 gap-1.5">
              {canvasState.elements.map((el) => (
                <button
                  key={el.id}
                  type="button"
                  onClick={() => setSelectedElementId(el.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs text-left truncate border ${
                    selectedElementId === el.id
                      ? 'bg-surface-soft border-brand text-brand-ink font-semibold'
                      : 'border-line text-ink-secondary hover:bg-surface-alt'
                  }`}
                >
                  {LAYER_LABELS[el.id] || el.id.replace('el-', '')}
                </button>
              ))}
            </div>
          </div>

          {selectedElement && (
            <div className="space-y-3 pt-2 border-t border-line-subtle">
              {selectedElement.type !== 'image' && (
                <div>
                  <label htmlFor="el-text-edit" className="block text-xs font-medium text-ink-secondary mb-1">
                    Texto / Preço
                  </label>
                  <textarea
                    id="el-text-edit"
                    rows={2}
                    value={selectedElement.text || ''}
                    onChange={(e) => updateSelectedElement({ text: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-xs border border-line-strong rounded-lg"
                  />
                </div>
              )}

              {selectedElement.type === 'image' && (
                <div>
                  <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-line-strong bg-surface-alt text-xs font-semibold text-brand-ink cursor-pointer">
                    Trocar Fotografia
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleSwapPhotoUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-ink-muted">Posição X</label>
                  <input
                    type="number"
                    value={selectedElement.x}
                    onChange={(e) => updateSelectedElement({ x: Number(e.target.value) || 0 })}
                    className="w-full px-2 py-1 text-xs font-mono border border-line-strong rounded"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-ink-muted">Posição Y</label>
                  <input
                    type="number"
                    value={selectedElement.y}
                    onChange={(e) => updateSelectedElement({ y: Number(e.target.value) || 0 })}
                    className="w-full px-2 py-1 text-xs font-mono border border-line-strong rounded"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-ink-muted">Largura</label>
                  <input
                    type="number"
                    value={selectedElement.width}
                    onChange={(e) => updateSelectedElement({ width: Math.max(40, Number(e.target.value) || 100) })}
                    className="w-full px-2 py-1 text-xs font-mono border border-line-strong rounded"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-ink-muted">Altura / Fonte</label>
                  <input
                    type="number"
                    value={selectedElement.type === 'image' ? selectedElement.height : selectedElement.fontSize || 32}
                    onChange={(e) => {
                      const v = Math.max(12, Number(e.target.value) || 24);
                      if (selectedElement.type === 'image') {
                        updateSelectedElement({ height: v });
                      } else {
                        updateSelectedElement({ fontSize: v });
                      }
                    }}
                    className="w-full px-2 py-1 text-xs font-mono border border-line-strong rounded"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-ink-muted mb-1">Cor do Texto</label>
                  <input
                    type="color"
                    value={selectedElement.color || '#261F30'}
                    onChange={(e) => updateSelectedElement({ color: e.target.value })}
                    className="w-full h-8 rounded cursor-pointer border border-line-strong"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-ink-muted mb-1">Fundo da Arte</label>
                  <input
                    type="color"
                    value={canvasState.backgroundColor}
                    onChange={(e) =>
                      commitCanvas({ ...canvasState, backgroundColor: e.target.value })
                    }
                    className="w-full h-8 rounded cursor-pointer border border-line-strong"
                  />
                </div>
              </div>
            </div>
          )}

          {generatedCaption && (
            <div className="pt-3 border-t border-line-subtle space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-ink">Legenda Gerada</span>
                <button
                  type="button"
                  onClick={() => void copyText('side-cap', generatedCaption)}
                  className="text-brand-ink hover:underline"
                >
                  {copiedField === 'side-cap' ? 'Copiada!' : 'Copiar'}
                </button>
              </div>
              <textarea
                rows={4}
                value={generatedCaption}
                onChange={(e) => setGeneratedCaption(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs border border-line-strong rounded-lg"
              />
            </div>
          )}

          {generatedWhatsappMsg && (
            <div className="pt-2 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-ink">Mensagem WhatsApp</span>
                <button
                  type="button"
                  onClick={() => void copyText('side-wa', generatedWhatsappMsg)}
                  className="text-brand-ink hover:underline"
                >
                  {copiedField === 'side-wa' ? 'Copiada!' : 'Copiar'}
                </button>
              </div>
              <textarea
                rows={3}
                value={generatedWhatsappMsg}
                onChange={(e) => setGeneratedWhatsappMsg(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs border border-line-strong rounded-lg"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
