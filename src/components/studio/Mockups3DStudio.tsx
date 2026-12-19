import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Download,
  Film,
  Heart,
  Image as ImageIcon,
  Layers,
  Move,
  Palette,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Sun,
  Upload,
  Video,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  ArtAsset,
  ArtworkPlacement,
  MockupCameraAngle,
  MockupCategoryId,
  MockupGeometryType,
  MockupProductSpec,
  MockupScenario,
} from '../../types';
import {
  createCustomMockupProduct,
  filterMockupProducts,
  MOCKUP_CATEGORY_LABELS,
} from '../../lib/mockupCatalog';
import { ThreeMockupEngine } from '../../lib/threeMockupEngine';

interface Mockups3DStudioProps {
  products: MockupProductSpec[];
  onAddCustomProduct: (product: MockupProductSpec) => void;
  scenarios: MockupScenario[];
  onSaveScenario: (scenario: MockupScenario) => void;
  onToggleFavoriteScenario: (scenarioId: string) => void;
  selectedProductId: string;
  onSelectProductId: (id: string) => void;
  placement: ArtworkPlacement;
  onChangePlacement: (next: ArtworkPlacement) => void;
  artAssets: ArtAsset[];
  onSendToProduction: (snapshotDataUrl: string) => void;
  onSaveMockupProject: (title: string, previewDataUrl: string) => void;
  onNotify: (msg: string) => void;
}

type ViewerMode = 'imagem' | '3d' | 'video';

export const Mockups3DStudio: React.FC<Mockups3DStudioProps> = ({
  products,
  onAddCustomProduct,
  scenarios,
  onSaveScenario,
  onToggleFavoriteScenario,
  selectedProductId,
  onSelectProductId,
  placement,
  onChangePlacement,
  artAssets,
  onSendToProduction,
  onSaveMockupProject,
  onNotify,
}) => {
  const [viewerMode, setViewerMode] = useState<ViewerMode>('3d');
  const [categoryFilter, setCategoryFilter] = useState<MockupCategoryId | 'todos'>('todos');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedScenarioId, setSelectedScenarioId] = useState(scenarios[0]?.id || 'cenario-labelle-lavanda');
  const [activeControlTab, setActiveControlTab] = useState<'arte' | 'cenario' | 'acabamento'>('arte');
  const [cameraAngle, setCameraAngle] = useState<MockupCameraAngle>('three-quarter');

  // Video recording state
  const [videoFormat, setVideoFormat] = useState<'square-1080' | 'reels-1080x1920' | 'landscape-1280'>('square-1080');
  const [videoDuration, setVideoDuration] = useState(4.5);
  const [isRecordingVideo, setIsRecordingVideo] = useState(false);
  const [recordProgress, setRecordProgress] = useState(0);
  const [recordedVideoUrl, setRecordedVideoUrl] = useState<string | null>(null);
  const [recordedVideoExt, setRecordedVideoExt] = useState<'mp4' | 'webm'>('webm');

  // Add custom product modal state
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customCategory, setCustomCategory] = useState<MockupCategoryId>('canecas-sublimacao');
  const [customGeometry, setCustomGeometry] = useState<MockupGeometryType>('mug');
  const [customWidthMm, setCustomWidthMm] = useState(200);
  const [customHeightMm, setCustomHeightMm] = useState(95);
  const [customMirror, setCustomMirror] = useState(true);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ThreeMockupEngine | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const backFileInputRef = useRef<HTMLInputElement | null>(null);
  const scenarioBgInputRef = useRef<HTMLInputElement | null>(null);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) || products[0],
    [products, selectedProductId]
  );

  const activeScenario = useMemo(
    () => scenarios.find((s) => s.id === selectedScenarioId) || scenarios[0],
    [scenarios, selectedScenarioId]
  );

  const filteredProducts = useMemo(
    () => filterMockupProducts(products, categoryFilter, searchQuery),
    [products, categoryFilter, searchQuery]
  );

  // Initialize Three.js engine once cleanly
  useEffect(() => {
    if (!mountRef.current) return;
    const engine = new ThreeMockupEngine(mountRef.current, selectedProduct, placement, activeScenario);
    engineRef.current = engine;
    engine.setCameraAngle('three-quarter');
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update 3D product & artwork texture whenever product or placement changes
  useEffect(() => {
    if (!engineRef.current) return;
    void engineRef.current.rebuildProduct(selectedProduct, placement);
  }, [selectedProduct, placement]);

  // Update 3D studio scenario whenever scenario changes
  useEffect(() => {
    if (!engineRef.current || !activeScenario) return;
    void engineRef.current.applyScenario(activeScenario);
  }, [activeScenario]);

  const handleSelectProduct = (prod: MockupProductSpec) => {
    onSelectProductId(prod.id);
    onChangePlacement({
      ...placement,
      bodyColor: prod.defaultBodyColor,
      interiorColor: prod.defaultInteriorColor || '#F5EFF9',
      accentColor: prod.defaultAccentColor || '#D8C2A0',
    });
  };

  const handleAngle = (angle: MockupCameraAngle) => {
    setCameraAngle(angle);
    engineRef.current?.setCameraAngle(angle);
  };

  const handleUploadArtwork = (e: React.ChangeEvent<HTMLInputElement>, target: 'front' | 'back') => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      if (target === 'front') {
        onChangePlacement({ ...placement, imageUrl: dataUrl });
        onNotify(`Arte aplicada automaticamente em ${selectedProduct.name}.`);
      } else {
        onChangePlacement({ ...placement, backImageUrl: dataUrl });
        onNotify('Arte do verso aplicada ao mockup 3D.');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleUploadScenarioBg = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const customScenario: MockupScenario = {
        id: `cenario-custom-${Date.now()}`,
        name: `Cenário Próprio (${file.name.slice(0, 18)})`,
        category: 'custom',
        bgTop: '#F5EFF9',
        bgBottom: '#E9DDF2',
        floorColor: '#EFE6F6',
        accentLightColor: '#FFF5EB',
        lightWarmth: 0.2,
        shadowOpacity: 0.3,
        customImageUrl: dataUrl,
        isFavorite: true,
        createdAt: new Date().toISOString(),
      };
      onSaveScenario(customScenario);
      setSelectedScenarioId(customScenario.id);
      onNotify('Fundo personalizado salvo nos seus cenários de estúdio.');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleDownloadImage = (format: 'png' | 'jpg') => {
    if (!engineRef.current) return;
    const dataUrl = engineRef.current.exportSnapshot(
      format === 'png' ? 'image/png' : 'image/jpeg',
      0.95
    );
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `labelle-mockup-${selectedProduct.id}.${format}`;
    a.click();
    onNotify(`Mockup exportado em ${format.toUpperCase()} de alta qualidade.`);
  };

  const handleRecordVideo = async () => {
    if (!engineRef.current || isRecordingVideo) return;
    setIsRecordingVideo(true);
    setRecordProgress(0);
    if (recordedVideoUrl) {
      URL.revokeObjectURL(recordedVideoUrl);
      setRecordedVideoUrl(null);
    }
    try {
      const res = await engineRef.current.recordPromotionalVideo({
        format: videoFormat,
        durationSec: videoDuration,
        onProgress: setRecordProgress,
      });
      setRecordedVideoUrl(res.url);
      setRecordedVideoExt(res.extension);
      onNotify(`Vídeo promocional 360° pronto para download (${res.extension.toUpperCase()}).`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Não foi possível gravar o vídeo.');
    } finally {
      setIsRecordingVideo(false);
    }
  };

  const handleCreateCustomProduct = (e: React.FormEvent) => {
    e.preventDefault();
    const created = createCustomMockupProduct({
      name: customName,
      category: customCategory,
      geometry: customGeometry,
      widthMm: customWidthMm,
      heightMm: customHeightMm,
      mirrorForPrint: customMirror,
    });
    onAddCustomProduct(created);
    handleSelectProduct(created);
    setShowAddProduct(false);
    setCustomName('');
    onNotify(`Produto "${created.name}" adicionado à biblioteca de mockups.`);
  };

  return (
    <div className="space-y-5">
      {/* Mode Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E9DDF2] bg-[var(--surface-card)] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          {([
            { id: 'imagem', label: 'Modo 1 · Mockup em Imagem', icon: ImageIcon },
            { id: '3d', label: 'Modo 2 · Mockup 3D Interativo', icon: Layers },
            { id: 'video', label: 'Modo 3 · Vídeo Promocional 360°', icon: Film },
          ] as const).map((m) => {
            const Icon = m.icon;
            const active = viewerMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setViewerMode(m.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? 'bg-[#9874B8] text-white shadow-sm'
                    : 'bg-[var(--surface-soft)] text-[var(--ink-main)] hover:bg-[#E9DDF2]/70'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {m.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const snap = engineRef.current?.exportSnapshot('image/png') || '';
              onSaveMockupProject(`Mockup · ${selectedProduct.name}`, snap);
            }}
            className="rounded-xl border border-[#D8C2A0] bg-[var(--surface-card)] px-3 py-2 text-xs font-semibold text-[var(--ink-main)] hover:bg-[#F5EFF9]"
          >
            Salvar Projeto
          </button>
          <button
            type="button"
            onClick={() => {
              const snap = engineRef.current?.exportSnapshot('image/png') || '';
              onSendToProduction(snap);
            }}
            className="rounded-xl bg-[#39343D] px-3.5 py-2 text-xs font-semibold text-white hover:opacity-90"
          >
            Preparar para Produção →
          </button>
        </div>
      </div>

      {/* Main 3-Column Studio Workspace: Library | 3D Stage | Controls */}
      <div className="grid gap-5 lg:grid-cols-[270px_minmax(0,1fr)_310px]">
        {/* Left: Product Mockup Library (30+ items + Add Custom) */}
        <div className="flex flex-col rounded-2xl border border-[#E9DDF2] bg-[var(--surface-card)] p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[var(--ink-main)]">Biblioteca de Produtos</h3>
              <p className="text-[11px] text-[var(--ink-muted)]">{products.length} moldes prontos</p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddProduct((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E9DDF2] bg-[var(--surface-soft)] px-2 py-1 text-[11px] font-semibold text-[#9874B8] hover:bg-[#E9DDF2]"
              title="Adicionar novo produto personalizado"
            >
              <Plus className="h-3.5 w-3.5" />
              Novo
            </button>
          </div>

          {showAddProduct && (
            <form
              onSubmit={handleCreateCustomProduct}
              className="mb-3 space-y-2 rounded-xl border border-[#D8C2A0] bg-[var(--surface-soft)] p-3 text-xs"
            >
              <p className="font-semibold text-[var(--ink-main)]">Cadastrar Molde Personalizado</p>
              <input
                type="text"
                required
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="Ex: Caneca Cônica 350ml"
                className="w-full rounded-lg border border-[#E9DDF2] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value as MockupCategoryId)}
                  className="rounded-lg border border-[#E9DDF2] bg-[var(--surface-card)] px-2 py-1.5 text-[11px]"
                >
                  <option value="canecas-sublimacao">Canecas / Sublimação</option>
                  <option value="papelaria-personalizada">Papelaria</option>
                  <option value="presentes-personalizados">Presentes</option>
                </select>
                <select
                  value={customGeometry}
                  onChange={(e) => setCustomGeometry(e.target.value as MockupGeometryType)}
                  className="rounded-lg border border-[#E9DDF2] bg-[var(--surface-card)] px-2 py-1.5 text-[11px]"
                >
                  <option value="mug">Caneca 3D</option>
                  <option value="bottle">Garrafa / Squeeze</option>
                  <option value="book">Agenda / Caderno</option>
                  <option value="box">Caixa Cartonagem</option>
                  <option value="tile">Azulejo / Placa</option>
                  <option value="tote">Ecobag</option>
                  <option value="shirt">Camiseta</option>
                  <option value="pillow">Almofada</option>
                  <option value="pouch">Necessaire / Estojo</option>
                  <option value="keychain">Chaveiro</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-[10px] text-[var(--ink-muted)]">
                  Largura (mm)
                  <input
                    type="number"
                    min={30}
                    max={800}
                    value={customWidthMm}
                    onChange={(e) => setCustomWidthMm(Number(e.target.value))}
                    className="mt-0.5 w-full rounded-lg border border-[#E9DDF2] bg-[var(--surface-card)] px-2 py-1 text-xs"
                  />
                </label>
                <label className="text-[10px] text-[var(--ink-muted)]">
                  Altura (mm)
                  <input
                    type="number"
                    min={30}
                    max={800}
                    value={customHeightMm}
                    onChange={(e) => setCustomHeightMm(Number(e.target.value))}
                    className="mt-0.5 w-full rounded-lg border border-[#E9DDF2] bg-[var(--surface-card)] px-2 py-1 text-xs"
                  />
                </label>
              </div>
              <label className="flex items-center gap-1.5 text-[11px] text-[var(--ink-muted)]">
                <input
                  type="checkbox"
                  checked={customMirror}
                  onChange={(e) => setCustomMirror(e.target.checked)}
                />
                Sublimável (espelhar na impressão)
              </label>
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="flex-1 rounded-lg bg-[#9874B8] py-1.5 text-[11px] font-semibold text-white"
                >
                  Adicionar
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddProduct(false)}
                  className="rounded-lg border border-[#E9DDF2] px-2.5 py-1.5 text-[11px]"
                >
                  Fechar
                </button>
              </div>
            </form>
          )}

          {/* Search + Category Tabs */}
          <div className="relative mb-2.5">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[var(--ink-muted)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar caneca, agenda, caixa..."
              className="w-full rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)] py-2 pl-8 pr-3 text-xs text-[var(--ink-main)] outline-none focus:border-[#9874B8]"
            />
          </div>

          <div className="mb-3 flex flex-wrap gap-1">
            {([
              { id: 'todos', label: 'Todos' },
              { id: 'canecas-sublimacao', label: 'Canecas' },
              { id: 'papelaria-personalizada', label: 'Papelaria' },
              { id: 'presentes-personalizados', label: 'Presentes' },
            ] as const).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                className={`rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                  categoryFilter === cat.id
                    ? 'bg-[#9874B8] text-white'
                    : 'bg-[var(--surface-soft)] text-[var(--ink-muted)] hover:text-[var(--ink-main)]'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Product list */}
          <div className="max-h-[470px] space-y-1.5 overflow-y-auto pr-1">
            {filteredProducts.map((item) => {
              const active = item.id === selectedProduct.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectProduct(item)}
                  className={`w-full rounded-xl border px-3 py-2.5 text-left transition ${
                    active
                      ? 'border-[#9874B8] bg-[#F5EFF9] dark:bg-[#9874B8]/20'
                      : 'border-transparent bg-[var(--surface-soft)]/70 hover:border-[#E9DDF2]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--ink-main)]">{item.name}</span>
                    {item.mirrorForPrint && (
                      <span className="shrink-0 rounded bg-[#D8C2A0]/25 px-1.5 py-0.5 text-[9px] font-semibold text-[#7A5E36] dark:text-[#EAD3B0]">
                        Subl.
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[10px] text-[var(--ink-muted)]">{item.subtitle}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Center: Unobstructed Interactive 3D & Studio Viewport */}
        <div className="flex flex-col rounded-2xl border border-[#E9DDF2] bg-[var(--surface-card)] p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#9874B8]">
                {MOCKUP_CATEGORY_LABELS[selectedProduct.category]}
              </span>
              <h3 className="text-base font-semibold text-[var(--ink-main)]">{selectedProduct.name}</h3>
              <p className="text-xs text-[var(--ink-muted)]">
                Área real: {selectedProduct.widthMm} × {selectedProduct.heightMm} mm · Sangria {selectedProduct.bleedMm} mm · {selectedProduct.recommendedDpi} DPI
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleDownloadImage('png')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#9874B8] px-3 py-2 text-xs font-semibold text-white hover:opacity-95"
              >
                <Download className="h-3.5 w-3.5" />
                Baixar PNG
              </button>
              <button
                type="button"
                onClick={() => handleDownloadImage('jpg')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)] px-3 py-2 text-xs font-semibold text-[var(--ink-main)] hover:bg-[#E9DDF2]"
              >
                JPG
              </button>
            </div>
          </div>

          {/* Isolated Three.js WebGL Stage (Zero backdrop-filter overlays) */}
          <div className="relative overflow-hidden rounded-2xl border border-[#E9DDF2] bg-[#F5EFF9]">
            <div
              ref={mountRef}
              data-testid="mockup-3d-viewport"
              className="h-[430px] w-full cursor-grab active:cursor-grabbing"
            />
          </div>

          {/* Compact Camera & Angle Bar beneath canvas (never obstructing the 3D object) */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {([
                { id: 'front', label: 'Frente' },
                { id: 'three-quarter', label: 'Ângulo 3/4' },
                { id: 'side', label: 'Lateral' },
                { id: 'back', label: 'Verso' },
                { id: 'top', label: 'Topo' },
              ] as const).map((ang) => (
                <button
                  key={ang.id}
                  type="button"
                  onClick={() => handleAngle(ang.id)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                    cameraAngle === ang.id
                      ? 'bg-[#9874B8] text-white'
                      : 'bg-[var(--surface-soft)] text-[var(--ink-main)] hover:bg-[#E9DDF2]'
                  }`}
                >
                  {ang.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => engineRef.current?.setZoomDelta(0.86)}
                className="rounded-lg border border-[#E9DDF2] bg-[var(--surface-soft)] p-1.5 text-[var(--ink-main)] hover:bg-[#E9DDF2]"
                title="Aproximar"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.setZoomDelta(1.16)}
                className="rounded-lg border border-[#E9DDF2] bg-[var(--surface-soft)] p-1.5 text-[var(--ink-main)] hover:bg-[#E9DDF2]"
                title="Afastar"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => handleAngle('three-quarter')}
                className="rounded-lg border border-[#E9DDF2] bg-[var(--surface-soft)] p-1.5 text-[var(--ink-main)] hover:bg-[#E9DDF2]"
                title="Centralizar visão"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Mode 3: Real 360° Video Generator Bar */}
          {viewerMode === 'video' && (
            <div className="mt-4 rounded-2xl border border-[#D8C2A0] bg-[var(--surface-soft)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h4 className="flex items-center gap-1.5 text-sm font-semibold text-[var(--ink-main)]">
                    <Video className="h-4 w-4 text-[#9874B8]" />
                    Gerador de Vídeo Promocional 360°
                  </h4>
                  <p className="text-xs text-[var(--ink-muted)]">
                    Gira o produto suavemente com zoom de vitrine e grava vídeo real para Instagram, Reels e WhatsApp.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isRecordingVideo}
                  onClick={handleRecordVideo}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#9874B8] px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
                >
                  <Film className="h-4 w-4" />
                  {isRecordingVideo ? `Gravando ${recordProgress}%...` : 'Gravar Vídeo 360°'}
                </button>
              </div>

              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label className="text-xs font-medium text-[var(--ink-main)]">
                  Formato do Vídeo
                  <select
                    value={videoFormat}
                    onChange={(e) => setVideoFormat(e.target.value as typeof videoFormat)}
                    className="mt-1 w-full rounded-xl border border-[#E9DDF2] bg-[var(--surface-card)] px-3 py-2 text-xs"
                  >
                    <option value="square-1080">Feed Instagram (1:1 Quadrado)</option>
                    <option value="reels-1080x1920">Reels / Stories / Status (9:16 Vertical)</option>
                    <option value="landscape-1280">Vitrine / WhatsApp (16:9 Horizontal)</option>
                  </select>
                </label>
                <label className="text-xs font-medium text-[var(--ink-main)]">
                  Duração da Rotação ({videoDuration.toFixed(1)}s)
                  <input
                    type="range"
                    min={3}
                    max={8}
                    step={0.5}
                    value={videoDuration}
                    onChange={(e) => setVideoDuration(Number(e.target.value))}
                    className="mt-2 w-full accent-[#9874B8]"
                  />
                </label>
              </div>

              {recordedVideoUrl && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E9DDF2] bg-[var(--surface-card)] p-3">
                  <video
                    src={recordedVideoUrl}
                    controls
                    loop
                    muted
                    className="h-28 rounded-lg border border-[#E9DDF2] bg-black"
                  />
                  <div className="flex flex-1 flex-col items-start gap-2">
                    <span className="text-xs font-semibold text-[var(--ink-main)]">
                      Vídeo promocional gravado com sucesso ({recordedVideoExt.toUpperCase()})
                    </span>
                    <a
                      href={recordedVideoUrl}
                      download={`labelle-video-360-${selectedProduct.id}.${recordedVideoExt}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#9874B8] px-3.5 py-2 text-xs font-semibold text-white"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Baixar Vídeo (.{recordedVideoExt})
                    </a>
                  </div>
                </div>
              )}
            </div>
          )}

          {viewerMode === 'imagem' && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E9DDF2] bg-[var(--surface-soft)] px-4 py-3 text-xs">
              <div className="flex items-center gap-2 text-[var(--ink-main)]">
                <Camera className="h-4 w-4 text-[#9874B8]" />
                <span>
                  Escolha o ângulo e o cenário ao lado para fotografar sua peça em alta resolução pronta para catálogo e redes sociais.
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleDownloadImage('png')}
                className="rounded-lg bg-[#9874B8] px-3 py-1.5 font-semibold text-white"
              >
                Capturar Foto Estúdio
              </button>
            </div>
          )}
        </div>

        {/* Right: Progressive-Disclosure Controls (Arte | Cenário | Acabamento) */}
        <div className="flex flex-col rounded-2xl border border-[#E9DDF2] bg-[var(--surface-card)] p-4">
          <div className="mb-4 grid grid-cols-3 gap-1 rounded-xl bg-[var(--surface-soft)] p-1">
            {([
              { id: 'arte', label: 'Arte', icon: Move },
              { id: 'cenario', label: 'Cenário', icon: Sun },
              { id: 'acabamento', label: 'Cores', icon: Palette },
            ] as const).map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveControlTab(tab.id)}
                  className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-semibold transition ${
                    activeControlTab === tab.id
                      ? 'bg-[var(--surface-card)] text-[#9874B8] shadow-sm'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink-main)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {activeControlTab === 'arte' && (
            <div className="space-y-4">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => handleUploadArtwork(e, 'front')}
                className="hidden"
              />
              <input
                ref={backFileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => handleUploadArtwork(e, 'back')}
                className="hidden"
              />

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#9874B8] px-3 py-2.5 text-xs font-semibold text-white hover:opacity-95"
                >
                  <Upload className="h-4 w-4" />
                  Carregar Arte (PNG / JPG)
                </button>

                {selectedProduct.supportsBackFace && (
                  <button
                    type="button"
                    onClick={() => backFileInputRef.current?.click()}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)] px-3 py-2 text-xs font-semibold text-[var(--ink-main)] hover:bg-[#E9DDF2]"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Carregar Arte do Verso
                  </button>
                )}

                {placement.imageUrl && (
                  <button
                    type="button"
                    onClick={() => onChangePlacement({ ...placement, imageUrl: null, backImageUrl: null })}
                    className="w-full rounded-lg py-1 text-[11px] font-medium text-[var(--ink-muted)] hover:text-rose-600"
                  >
                    Restaurar arte padrão LA’BELLE
                  </button>
                )}
              </div>

              {/* Pick from existing Studio Arts */}
              {artAssets.length > 0 && (
                <div>
                  <p className="mb-1.5 text-[11px] font-semibold text-[var(--ink-muted)]">
                    Usar arte criada no Estúdio
                  </p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {artAssets.slice(0, 6).map((art) => (
                      <button
                        key={art.id}
                        type="button"
                        onClick={() => {
                          onChangePlacement({ ...placement, imageUrl: art.imageUrl });
                          onNotify(`Arte "${art.title}" aplicada ao mockup 3D.`);
                        }}
                        className="group relative overflow-hidden rounded-lg border border-[#E9DDF2] bg-[var(--surface-soft)]"
                        title={art.title}
                      >
                        <img src={art.imageUrl} alt={art.title} className="h-14 w-full object-cover" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Position, scale, rotation sliders */}
              <div className="space-y-2.5 rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)]/70 p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[var(--ink-main)]">Enquadramento</span>
                  <div className="flex gap-1">
                    {(['cover', 'contain'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => onChangePlacement({ ...placement, fitMode: mode })}
                        className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                          placement.fitMode === mode
                            ? 'bg-[#9874B8] text-white'
                            : 'bg-[var(--surface-card)] text-[var(--ink-muted)]'
                        }`}
                      >
                        {mode === 'cover' ? 'Preencher' : 'Inteira'}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="block text-[11px] text-[var(--ink-muted)]">
                  Escala ({Math.round(placement.scale * 100)}%)
                  <input
                    type="range"
                    min={0.4}
                    max={2}
                    step={0.05}
                    value={placement.scale}
                    onChange={(e) => onChangePlacement({ ...placement, scale: Number(e.target.value) })}
                    className="mt-1 w-full accent-[#9874B8]"
                  />
                </label>

                <label className="block text-[11px] text-[var(--ink-muted)]">
                  Posição Horizontal ({Math.round(placement.offsetX * 100)}%)
                  <input
                    type="range"
                    min={-0.4}
                    max={0.4}
                    step={0.02}
                    value={placement.offsetX}
                    onChange={(e) => onChangePlacement({ ...placement, offsetX: Number(e.target.value) })}
                    className="mt-1 w-full accent-[#9874B8]"
                  />
                </label>

                <label className="block text-[11px] text-[var(--ink-muted)]">
                  Posição Vertical ({Math.round(placement.offsetY * 100)}%)
                  <input
                    type="range"
                    min={-0.4}
                    max={0.4}
                    step={0.02}
                    value={placement.offsetY}
                    onChange={(e) => onChangePlacement({ ...placement, offsetY: Number(e.target.value) })}
                    className="mt-1 w-full accent-[#9874B8]"
                  />
                </label>

                <label className="block text-[11px] text-[var(--ink-muted)]">
                  Rotação ({placement.rotationDeg}°)
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    step={5}
                    value={placement.rotationDeg}
                    onChange={(e) => onChangePlacement({ ...placement, rotationDeg: Number(e.target.value) })}
                    className="mt-1 w-full accent-[#9874B8]"
                  />
                </label>

                {selectedProduct.isMagicHeatReveal && (
                  <label className="block border-t border-[#E9DDF2] pt-2 text-[11px] font-medium text-[#9874B8]">
                    Efeito Caneca Mágica (Líquido Quente: {placement.heatRevealPercent ?? 78}%)
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={placement.heatRevealPercent ?? 78}
                      onChange={(e) =>
                        onChangePlacement({ ...placement, heatRevealPercent: Number(e.target.value) })
                      }
                      className="mt-1 w-full accent-[#9874B8]"
                    />
                  </label>
                )}
              </div>
            </div>
          )}

          {activeControlTab === 'cenario' && (
            <div className="space-y-3">
              <input
                ref={scenarioBgInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleUploadScenarioBg}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => scenarioBgInputRef.current?.click()}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#D8C2A0] bg-[var(--surface-soft)] px-3 py-2 text-xs font-semibold text-[var(--ink-main)] hover:bg-[#F5EFF9]"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#9874B8]" />
                Enviar Fundo Próprio de Cenário
              </button>

              <div className="max-h-[360px] space-y-1.5 overflow-y-auto pr-1">
                {scenarios.map((sc) => {
                  const active = sc.id === activeScenario.id;
                  return (
                    <div
                      key={sc.id}
                      className={`flex items-center justify-between gap-2 rounded-xl border p-2 transition ${
                        active
                          ? 'border-[#9874B8] bg-[#F5EFF9] dark:bg-[#9874B8]/20'
                          : 'border-transparent bg-[var(--surface-soft)]/70 hover:border-[#E9DDF2]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedScenarioId(sc.id)}
                        className="flex flex-1 items-center gap-2.5 text-left"
                      >
                        <span
                          className="h-7 w-7 shrink-0 rounded-lg border border-black/10"
                          style={{
                            background: sc.customImageUrl
                              ? `url(${sc.customImageUrl}) center/cover`
                              : `linear-gradient(135deg, ${sc.bgTop}, ${sc.bgBottom})`,
                          }}
                        />
                        <span className="text-xs font-medium text-[var(--ink-main)]">{sc.name}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleFavoriteScenario(sc.id)}
                        className={`rounded-lg p-1.5 ${
                          sc.isFavorite ? 'text-[#9874B8]' : 'text-[var(--ink-muted)]'
                        }`}
                        title="Favoritar cenário"
                      >
                        <Heart className="h-3.5 w-3.5" fill={sc.isFavorite ? 'currentColor' : 'none'} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeControlTab === 'acabamento' && (
            <div className="space-y-4">
              <p className="text-xs text-[var(--ink-muted)]">
                Personalize as cores físicas do produto (corpo, interior, alça, espiral wire-o, fita e detalhes).
              </p>

              <div className="space-y-3">
                <label className="flex items-center justify-between rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)] px-3 py-2 text-xs">
                  <span className="font-medium text-[var(--ink-main)]">Cor do Corpo / Base</span>
                  <input
                    type="color"
                    value={placement.bodyColor}
                    onChange={(e) => onChangePlacement({ ...placement, bodyColor: e.target.value })}
                    className="h-7 w-10 cursor-pointer rounded border-0 bg-transparent"
                  />
                </label>

                <label className="flex items-center justify-between rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)] px-3 py-2 text-xs">
                  <span className="font-medium text-[var(--ink-main)]">Interior / Miolo</span>
                  <input
                    type="color"
                    value={placement.interiorColor}
                    onChange={(e) => onChangePlacement({ ...placement, interiorColor: e.target.value })}
                    className="h-7 w-10 cursor-pointer rounded border-0 bg-transparent"
                  />
                </label>

                <label className="flex items-center justify-between rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)] px-3 py-2 text-xs">
                  <span className="font-medium text-[var(--ink-main)]">Alça / Wire-o / Laço</span>
                  <input
                    type="color"
                    value={placement.accentColor}
                    onChange={(e) => onChangePlacement({ ...placement, accentColor: e.target.value })}
                    className="h-7 w-10 cursor-pointer rounded border-0 bg-transparent"
                  />
                </label>
              </div>

              <div>
                <p className="mb-2 text-[11px] font-semibold text-[var(--ink-muted)]">
                  Combinações LA’BELLE rápidas
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { name: 'Branco & Lilás', body: '#FFFFFF', interior: '#9874B8', accent: '#9874B8' },
                    { name: 'Lavanda & Champagne', body: '#E9DDF2', interior: '#FFFDF9', accent: '#D8C2A0' },
                    { name: 'Branco Boutique', body: '#FFFFFF', interior: '#FAF8FC', accent: '#D8C2A0' },
                    { name: 'Noite & Dourado', body: '#39343D', interior: '#E9DDF2', accent: '#D8C2A0' },
                  ].map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() =>
                        onChangePlacement({
                          ...placement,
                          bodyColor: preset.body,
                          interiorColor: preset.interior,
                          accentColor: preset.accent,
                        })
                      }
                      className="rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)] px-2.5 py-2 text-left text-[11px] font-medium text-[var(--ink-main)] hover:border-[#9874B8]"
                    >
                      <div className="mb-1 flex gap-1">
                        <span className="h-3 w-3 rounded-full border border-black/15" style={{ background: preset.body }} />
                        <span className="h-3 w-3 rounded-full border border-black/15" style={{ background: preset.interior }} />
                        <span className="h-3 w-3 rounded-full border border-black/15" style={{ background: preset.accent }} />
                      </div>
                      {preset.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
