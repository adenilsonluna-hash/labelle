import React, { useEffect, useState } from 'react';
import {
  Baby,
  BookOpen,
  CheckCircle2,
  FolderHeart,
  Layers,
  Palette,
  Printer,
  Sparkles,
  Wand2,
} from 'lucide-react';
import type {
  AiProviderStatus,
  AiUsageLog,
  ArtAsset,
  ArtworkPlacement,
  MioloTemplateRecord,
  MockupProductSpec,
  MockupScenario,
  Product,
  StoreSettings,
  StudioProjectRecord,
  StudioTabId,
} from '../../types';
import {
  INITIAL_MOCKUP_PRODUCTS,
  INITIAL_MOCKUP_SCENARIOS,
} from '../../lib/mockupCatalog';
import { DEFAULT_MIOLO_TEMPLATES } from '../../lib/plannerEngine';
import { CreativeStudioView } from '../CreativeStudioView';
import { Mockups3DStudio } from './Mockups3DStudio';
import { StationeryPlannerStudio } from './StationeryPlannerStudio';
import { NotebooksStudio } from './NotebooksStudio';
import { SublimationPatternsStudio } from './SublimationPatternsStudio';
import { ProductionFilesStudio } from './ProductionFilesStudio';
import { StudioLibraryProjects } from './StudioLibraryProjects';

interface StudioHubViewProps {
  settings: StoreSettings;
  products: Product[];
  providers: AiProviderStatus[];
  arts: ArtAsset[];
  adminToken: string | null;
  initialProductId?: string | null;
  initialArt?: ArtAsset | null;
  studioProjects: StudioProjectRecord[];
  mioloTemplates: MioloTemplateRecord[];
  mockupScenarios: MockupScenario[];
  onSaveArt: (art: Omit<ArtAsset, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onRecordAiUsage: (entry: Omit<AiUsageLog, 'id' | 'createdAt'>) => Promise<void>;
  onUpsertStudioProject: (project: StudioProjectRecord) => Promise<void>;
  onUpsertMioloTemplate: (tpl: MioloTemplateRecord) => Promise<void>;
  onDeleteMioloTemplate: (id: string) => Promise<void>;
  onUpsertMockupScenario: (scenario: MockupScenario) => Promise<void>;
}

const CUSTOM_PRODUCTS_STORAGE_KEY = 'labelle_studio_custom_mockup_products_v1';

const STUDIO_TABS: Array<{
  id: StudioTabId;
  label: string;
  shortDesc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'mockups', label: 'Mockups 3D & Vídeo', shortDesc: '33+ produtos · 360° e vídeo', icon: Layers },
  { id: 'papelaria', label: 'Papelaria & Agendas', shortDesc: 'Capas, miolos anuais e PDF', icon: BookOpen },
  { id: 'cadernetas', label: 'Cadernetas', shortDesc: 'Bebê, escolar e recordações', icon: Baby },
  { id: 'sublimacao', label: 'Sublimação & Estampas', shortDesc: 'Canecas, padrões e espelho', icon: Palette },
  { id: 'criar-arte', label: 'Criar Arte IA', shortDesc: 'Canvas 2D e Pack 1 Clique', icon: Sparkles },
  { id: 'producao', label: 'Arquivos Produção', shortDesc: 'Preflight, 300 DPI, PDF/SVG', icon: Printer },
  { id: 'biblioteca', label: 'Minha Biblioteca', shortDesc: 'Projetos, versões e guia', icon: FolderHeart },
];

export const StudioHubView: React.FC<StudioHubViewProps> = ({
  settings,
  products,
  providers,
  arts,
  adminToken,
  initialProductId,
  initialArt,
  studioProjects,
  mioloTemplates,
  mockupScenarios,
  onSaveArt,
  onRecordAiUsage,
  onUpsertStudioProject,
  onUpsertMioloTemplate,
  onDeleteMioloTemplate,
  onUpsertMockupScenario,
}) => {
  const [activeTab, setActiveTab] = useState<StudioTabId>(() =>
    initialArt || initialProductId ? 'criar-arte' : 'mockups'
  );
  const [toast, setToast] = useState<string | null>(null);

  // Mockup products catalog (built-in 33 + user custom products persisted locally)
  const [customProducts, setCustomProducts] = useState<MockupProductSpec[]>(() => {
    try {
      const raw = localStorage.getItem(CUSTOM_PRODUCTS_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as MockupProductSpec[]) : [];
    } catch {
      return [];
    }
  });

  const allMockupProducts = [...customProducts, ...INITIAL_MOCKUP_PRODUCTS];
  const allScenarios = mockupScenarios.length > 0 ? mockupScenarios : INITIAL_MOCKUP_SCENARIOS;
  const allMioloTemplates = mioloTemplates.length > 0 ? mioloTemplates : DEFAULT_MIOLO_TEMPLATES;

  // Shared active mockup & production workflow state (enables 1-click flow across tabs)
  const [selectedMockupProductId, setSelectedMockupProductId] = useState<string>('caneca-branca-325');
  const [placement, setPlacement] = useState<ArtworkPlacement>({
    imageUrl: null,
    backImageUrl: null,
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    rotationDeg: 0,
    fitMode: 'cover',
    bodyColor: '#FFFFFF',
    interiorColor: '#FAF8FC',
    accentColor: '#FFFFFF',
    heatRevealPercent: 78,
  });
  const [lastMockupSnapshotUrl, setLastMockupSnapshotUrl] = useState<string | null>(null);

  useEffect(() => {
    if (initialArt || initialProductId) {
      setActiveTab('criar-arte');
    }
  }, [initialArt, initialProductId]);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 4000);
  };

  const handleAddCustomMockupProduct = (prod: MockupProductSpec) => {
    const next = [prod, ...customProducts];
    setCustomProducts(next);
    try {
      localStorage.setItem(CUSTOM_PRODUCTS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore quota error
    }
  };

  const handleToggleFavoriteScenario = async (scenarioId: string) => {
    const found = allScenarios.find((s) => s.id === scenarioId);
    if (!found) return;
    await onUpsertMockupScenario({ ...found, isFavorite: !found.isFavorite });
    notify(found.isFavorite ? 'Cenário removido dos favoritos.' : 'Cenário salvo nos favoritos LA’BELLE.');
  };

  const handleSaveVersionedProject = async (
    title: string,
    type: StudioProjectRecord['type'],
    previewUrl: string,
    snapshotJson: string,
    productId?: string
  ) => {
    const now = new Date().toISOString();
    const existing = studioProjects.find((p) => p.title.toLowerCase() === title.toLowerCase() && p.type === type);
    const prodName = allMockupProducts.find((p) => p.id === (productId || selectedMockupProductId))?.name;

    if (existing) {
      const nextVer = existing.currentVersion + 1;
      const updated: StudioProjectRecord = {
        ...existing,
        previewImageUrl: previewUrl || existing.previewImageUrl,
        currentVersion: nextVer,
        snapshotJson,
        updatedAt: now,
        versions: [
          {
            version: nextVer,
            savedAt: now,
            note: `Atualização v${nextVer}`,
            snapshotJson,
            previewImageUrl: previewUrl || existing.previewImageUrl,
          },
          ...existing.versions,
        ].slice(0, 12),
      };
      await onUpsertStudioProject(updated);
      notify(`Projeto "${title}" atualizado para a versão v${nextVer} (versões anteriores preservadas).`);
    } else {
      const created: StudioProjectRecord = {
        id: `proj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title,
        type,
        productId: productId || selectedMockupProductId,
        productName: prodName,
        previewImageUrl: previewUrl,
        favorite: false,
        archived: false,
        currentVersion: 1,
        snapshotJson,
        versions: [
          {
            version: 1,
            savedAt: now,
            note: 'Versão inicial',
            snapshotJson,
            previewImageUrl: previewUrl,
          },
        ],
        createdAt: now,
        updatedAt: now,
      };
      await onUpsertStudioProject(created);
      notify(`Projeto "${title}" salvo na Minha Biblioteca LA’BELLE.`);
    }
  };

  const handleToggleFavoriteProject = async (id: string) => {
    const target = studioProjects.find((p) => p.id === id);
    if (!target) return;
    await onUpsertStudioProject({ ...target, favorite: !target.favorite, updatedAt: new Date().toISOString() });
  };

  const handleDuplicateProject = async (id: string) => {
    const target = studioProjects.find((p) => p.id === id);
    if (!target) return;
    const now = new Date().toISOString();
    await onUpsertStudioProject({
      ...target,
      id: `proj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: `${target.title} (Cópia)`,
      archived: false,
      createdAt: now,
      updatedAt: now,
    });
    notify(`Projeto "${target.title}" duplicado.`);
  };

  const handleArchiveProject = async (id: string) => {
    const target = studioProjects.find((p) => p.id === id);
    if (!target) return;
    await onUpsertStudioProject({ ...target, archived: !target.archived, updatedAt: new Date().toISOString() });
    notify(target.archived ? 'Projeto restaurado para ativos.' : 'Projeto movido para arquivados.');
  };

  const handleRestoreVersion = async (projectId: string, versionNumber: number) => {
    const target = studioProjects.find((p) => p.id === projectId);
    if (!target) return;
    const ver = target.versions.find((v) => v.version === versionNumber);
    if (!ver) return;
    const now = new Date().toISOString();
    await onUpsertStudioProject({
      ...target,
      currentVersion: ver.version,
      snapshotJson: ver.snapshotJson,
      previewImageUrl: ver.previewImageUrl || target.previewImageUrl,
      updatedAt: now,
    });
    notify(`Versão v${versionNumber} de "${target.title}" restaurada com segurança!`);
  };

  return (
    <div className="space-y-5 animate-boutique-rise">
      {/* Calm Boutique Studio Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#9874B8]">
            <Wand2 className="h-3.5 w-3.5" />
            LA’BELLE Studio Criativo
          </span>
          <h1 className="mt-1 font-editorial text-2xl font-semibold text-ink sm:text-3xl">
            Estúdio Completo de Criação, Mockups 3D e Produção
          </h1>
          <p className="mt-1 text-xs text-ink-muted">
            Crie artes, personalize papelaria e agendas anuais, visualize em 3D/vídeo 360° e exporte arquivos prontos para impressão.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('biblioteca')}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8C2A0] bg-surface px-3.5 py-2 text-xs font-semibold text-ink hover:bg-surface-alt"
        >
          <Sparkles className="h-3.5 w-3.5 text-[#9874B8]" />
          Gerador Guiado ({studioProjects.length} projetos)
        </button>
      </div>

      {/* Toast Notification Banner */}
      {toast && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-[#9874B8]/40 bg-[#F5EFF9] px-4 py-2.5 text-xs font-medium text-[#39343D] dark:bg-[#2A203D] dark:text-[#F5F1FA]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#9874B8]" />
          <span>{toast}</span>
        </div>
      )}

      {/* Clean Sub-Module Navigation Tabs */}
      <nav
        aria-label="Áreas do Estúdio Criativo"
        className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7"
      >
        {STUDIO_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`group flex min-w-0 items-center gap-2 rounded-2xl border px-2.5 py-2 text-left transition ${
                active
                  ? 'border-[#9874B8] bg-[#9874B8] text-white shadow-sm'
                  : 'border-line bg-surface text-ink hover:border-[#9874B8]/60 hover:bg-surface-alt'
              }`}
            >
              <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-white' : 'text-[#9874B8]'}`} />
              <div className="min-w-0 flex-1">
                <span className="block truncate text-[11px] font-semibold leading-tight">{tab.label}</span>
                <span
                  className={`block truncate text-[10px] leading-tight ${
                    active ? 'text-white/85' : 'text-ink-muted'
                  }`}
                >
                  {tab.shortDesc}
                </span>
              </div>
            </button>
          );
        })}
      </nav>

      {/* Active Module Viewport */}
      <div>
        {activeTab === 'mockups' && (
          <Mockups3DStudio
            products={allMockupProducts}
            onAddCustomProduct={handleAddCustomMockupProduct}
            scenarios={allScenarios}
            onSaveScenario={onUpsertMockupScenario}
            onToggleFavoriteScenario={handleToggleFavoriteScenario}
            selectedProductId={selectedMockupProductId}
            onSelectProductId={setSelectedMockupProductId}
            placement={placement}
            onChangePlacement={setPlacement}
            artAssets={arts}
            onSendToProduction={(snap) => {
              setLastMockupSnapshotUrl(snap);
              setActiveTab('producao');
              notify('Mockup enviado para a área de Arquivos para Produção.');
            }}
            onSaveMockupProject={(title, snap) => {
              setLastMockupSnapshotUrl(snap);
              void handleSaveVersionedProject(
                title,
                'mockup',
                snap,
                JSON.stringify({ selectedMockupProductId, placement }),
                selectedMockupProductId
              );
            }}
            onNotify={notify}
          />
        )}

        {activeTab === 'papelaria' && (
          <StationeryPlannerStudio
            products={allMockupProducts}
            mioloTemplates={allMioloTemplates}
            onSaveMioloTemplate={onUpsertMioloTemplate}
            onDeleteMioloTemplate={onDeleteMioloTemplate}
            onApplyCoverToMockup3D={(frontUrl, backUrl, prodId, spineColor) => {
              setSelectedMockupProductId(prodId);
              const prod = allMockupProducts.find((p) => p.id === prodId);
              setPlacement((prev) => ({
                ...prev,
                imageUrl: frontUrl,
                backImageUrl: backUrl,
                spineColor,
                bodyColor: prod?.defaultBodyColor || prev.bodyColor,
                accentColor: prod?.defaultAccentColor || '#D8C2A0',
                scale: 1,
                offsetX: 0,
                offsetY: 0,
                rotationDeg: 0,
              }));
              setActiveTab('mockups');
              notify('Capa (frente e verso) aplicada automaticamente no Mockup 3D!');
            }}
            onSaveStudioProject={(title, type, previewUrl, snapshotJson) =>
              void handleSaveVersionedProject(title, type, previewUrl, snapshotJson)
            }
            onNotify={notify}
          />
        )}

        {activeTab === 'cadernetas' && (
          <NotebooksStudio
            onSendCoverTo3D={(coverDataUrl, prodId, themeColor) => {
              setSelectedMockupProductId(prodId);
              setPlacement((prev) => ({
                ...prev,
                imageUrl: coverDataUrl,
                backImageUrl: null,
                spineColor: themeColor,
                bodyColor: '#F5EFF9',
                accentColor: '#D8C2A0',
                scale: 1,
                offsetX: 0,
                offsetY: 0,
                rotationDeg: 0,
              }));
              setActiveTab('mockups');
              notify('Capa da caderneta aplicada no Mockup 3D!');
            }}
            onSaveProject={(title, previewUrl, snapshotJson) =>
              void handleSaveVersionedProject(title, 'caderneta', previewUrl, snapshotJson, 'caderneta-saude-bebe')
            }
            onNotify={notify}
          />
        )}

        {activeTab === 'sublimacao' && (
          <SublimationPatternsStudio
            products={allMockupProducts}
            adminToken={adminToken}
            freeModeOnly={settings.freeModeOnly}
            allowPaidWithConfirm={settings.allowPaidWithConfirm}
            onApplyToMockup3D={(artworkDataUrl, prodId) => {
              setSelectedMockupProductId(prodId);
              const prod = allMockupProducts.find((p) => p.id === prodId);
              setPlacement((prev) => ({
                ...prev,
                imageUrl: artworkDataUrl,
                bodyColor: prod?.defaultBodyColor || '#FFFFFF',
                interiorColor: prod?.defaultInteriorColor || '#FAF8FC',
                accentColor: prod?.defaultAccentColor || '#FFFFFF',
                scale: 1,
                offsetX: 0,
                offsetY: 0,
                rotationDeg: 0,
              }));
              setActiveTab('mockups');
              notify('Estampa sublimável aplicada no Mockup 3D!');
            }}
            onSendToProduction={(artworkDataUrl, prodId) => {
              setSelectedMockupProductId(prodId);
              setPlacement((prev) => ({ ...prev, imageUrl: artworkDataUrl }));
              setActiveTab('producao');
              notify('Estampa enviada para pré-verificação gráfica na Produção.');
            }}
            onSaveProject={(title, previewUrl, snapshotJson) =>
              void handleSaveVersionedProject(title, 'sublimacao', previewUrl, snapshotJson)
            }
            onNotify={notify}
          />
        )}

        {activeTab === 'criar-arte' && (
          <div className="space-y-3">
            {arts.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#D8C2A0]/60 bg-surface px-4 py-2.5 text-xs">
                <span className="text-ink-muted">
                  Dica: salve sua arte abaixo e clique ao lado para visualizar a última arte salva aplicada em um Mockup 3D.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const latest = arts[0];
                    if (!latest) return;
                    setPlacement((p) => ({ ...p, imageUrl: latest.imageUrl }));
                    setActiveTab('mockups');
                    notify(`Arte "${latest.title}" enviada para o Mockup 3D!`);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#9874B8] px-3 py-1.5 font-semibold text-white"
                >
                  <Layers className="h-3.5 w-3.5" />
                  Aplicar Última Arte no Mockup 3D
                </button>
              </div>
            )}
            <CreativeStudioView
              settings={settings}
              products={products}
              providers={providers}
              initialProductId={initialProductId}
              initialArt={initialArt}
              onSaveArt={onSaveArt}
              onRecordAiUsage={onRecordAiUsage}
            />
          </div>
        )}

        {activeTab === 'producao' && (
          <ProductionFilesStudio
            products={allMockupProducts}
            selectedProductId={selectedMockupProductId}
            onSelectProductId={setSelectedMockupProductId}
            activeArtworkUrl={placement.imageUrl}
            mockupPreviewUrl={lastMockupSnapshotUrl}
            onChangeArtworkUrl={(url) => setPlacement((p) => ({ ...p, imageUrl: url }))}
            onNotify={notify}
          />
        )}

        {activeTab === 'biblioteca' && (
          <StudioLibraryProjects
            projects={studioProjects}
            mioloTemplates={allMioloTemplates}
            scenarios={allScenarios}
            products={allMockupProducts}
            onToggleFavoriteProject={handleToggleFavoriteProject}
            onDuplicateProject={handleDuplicateProject}
            onArchiveProject={handleArchiveProject}
            onRestoreVersion={handleRestoreVersion}
            onOpenProjectTab={(tab, proj) => {
              if (proj?.productId) setSelectedMockupProductId(proj.productId);
              if (proj?.previewImageUrl && tab === 'mockups') {
                setLastMockupSnapshotUrl(proj.previewImageUrl);
              }
              setActiveTab(tab);
            }}
            onQuickWizardLaunch={({ productId, customerName, themeLabel, destination }) => {
              setSelectedMockupProductId(productId);
              setActiveTab(destination);
              notify(`Assistente iniciado: ${customerName} · Tema "${themeLabel}".`);
            }}
          />
        )}
      </div>
    </div>
  );
};
