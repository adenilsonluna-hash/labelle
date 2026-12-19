import React, { useMemo, useState } from 'react';
import {
  Archive,
  Copy,
  FolderHeart,
  History,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  Wand2,
} from 'lucide-react';
import type {
  MioloTemplateRecord,
  MockupProductSpec,
  MockupScenario,
  StudioProjectRecord,
  StudioTabId,
} from '../../types';

interface StudioLibraryProjectsProps {
  projects: StudioProjectRecord[];
  mioloTemplates: MioloTemplateRecord[];
  scenarios: MockupScenario[];
  products: MockupProductSpec[];
  onToggleFavoriteProject: (id: string) => void;
  onDuplicateProject: (id: string) => void;
  onArchiveProject: (id: string) => void;
  onRestoreVersion: (projectId: string, versionNumber: number) => void;
  onOpenProjectTab: (tab: StudioTabId, project?: StudioProjectRecord) => void;
  onQuickWizardLaunch: (params: {
    productId: string;
    customerName: string;
    themeLabel: string;
    destination: 'mockups' | 'papelaria' | 'sublimacao' | 'cadernetas';
  }) => void;
}

export const StudioLibraryProjects: React.FC<StudioLibraryProjectsProps> = ({
  projects,
  mioloTemplates,
  scenarios,
  products,
  onToggleFavoriteProject,
  onDuplicateProject,
  onArchiveProject,
  onRestoreVersion,
  onOpenProjectTab,
  onQuickWizardLaunch,
}) => {
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'ativos' | 'favoritos' | 'arquivados'>('ativos');
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);

  // Section 8: Gerador Guiado por Etapas
  const [wizardProductId, setWizardProductId] = useState(products[0]?.id || 'caneca-branca-325');
  const [wizardName, setWizardName] = useState('');
  const [wizardTheme, setWizardTheme] = useState('Boutique Lilás LA’BELLE');

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (filterMode === 'arquivados' && !p.archived) return false;
      if (filterMode === 'ativos' && p.archived) return false;
      if (filterMode === 'favoritos' && (!p.favorite || p.archived)) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.type.toLowerCase().includes(q) ||
        (p.productName || '').toLowerCase().includes(q)
      );
    });
  }, [projects, search, filterMode]);

  const favoriteScenarios = useMemo(() => scenarios.filter((s) => s.isFavorite), [scenarios]);

  const handleWizardStart = () => {
    const prod = products.find((p) => p.id === wizardProductId) || products[0];
    const dest: 'mockups' | 'papelaria' | 'sublimacao' | 'cadernetas' =
      prod.id.includes('caderneta')
        ? 'cadernetas'
        : prod.category === 'papelaria-personalizada'
          ? 'papelaria'
          : prod.mirrorForPrint
            ? 'sublimacao'
            : 'mockups';
    onQuickWizardLaunch({
      productId: prod.id,
      customerName: wizardName.trim() || 'Cliente LA’BELLE',
      themeLabel: wizardTheme,
      destination: dest,
    });
  };

  return (
    <div className="space-y-5">
      {/* Section 8: Guided Step-by-Step Creation Wizard */}
      <div className="rounded-2xl border border-[#D8C2A0] bg-[var(--surface-card)] p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-main)]">
              <Wand2 className="h-4 w-4 text-[#9874B8]" />
              Gerador Guiado por Etapas (Criação Rápida)
            </h3>
            <p className="text-xs text-[var(--ink-muted)]">
              Escolha o produto, o tema e o nome da cliente — o estúdio abre pronto para personalizar, visualizar em 3D e imprimir.
            </p>
          </div>
          <button
            type="button"
            onClick={handleWizardStart}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#9874B8] px-4 py-2 text-xs font-semibold text-white hover:opacity-95"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Criar Produto Guiado →
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-xs font-medium text-[var(--ink-main)]">
            1. Escolha o Produto
            <select
              value={wizardProductId}
              onChange={(e) => setWizardProductId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)] px-3 py-2 text-xs"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-medium text-[var(--ink-main)]">
            2. Tema / Estilo
            <select
              value={wizardTheme}
              onChange={(e) => setWizardTheme(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)] px-3 py-2 text-xs"
            >
              <option>Boutique Lilás LA’BELLE</option>
              <option>Floral Delicado Champagne</option>
              <option>Infantil / Maternidade Suave</option>
              <option>Executivo Minimalista</option>
              <option>Presente Afetivo Dia das Mães</option>
            </select>
          </label>
          <label className="text-xs font-medium text-[var(--ink-main)]">
            3. Nome para Personalizar
            <input
              type="text"
              value={wizardName}
              onChange={(e) => setWizardName(e.target.value)}
              placeholder="Ex: Maria Clara"
              className="mt-1 w-full rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)] px-3 py-2 text-xs"
            />
          </label>
        </div>
      </div>

      {/* Summary Cards: Minha Biblioteca LA'BELLE */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#E9DDF2] bg-[var(--surface-card)] p-4">
          <span className="text-[11px] font-medium text-[var(--ink-muted)]">Projetos Salvos</span>
          <p className="mt-1 text-2xl font-bold text-[#9874B8]">{projects.length}</p>
          <p className="text-[11px] text-[var(--ink-muted)]">Com histórico de versões preservado</p>
        </div>
        <div className="rounded-2xl border border-[#E9DDF2] bg-[var(--surface-card)] p-4">
          <span className="text-[11px] font-medium text-[var(--ink-muted)]">Modelos de Miolo</span>
          <p className="mt-1 text-2xl font-bold text-[#9874B8]">{mioloTemplates.length}</p>
          <p className="text-[11px] text-[var(--ink-muted)]">Prontos para reutilizar em qualquer ano</p>
        </div>
        <div className="rounded-2xl border border-[#E9DDF2] bg-[var(--surface-card)] p-4">
          <span className="text-[11px] font-medium text-[var(--ink-muted)]">Cenários Favoritos 3D</span>
          <p className="mt-1 text-2xl font-bold text-[#9874B8]">{favoriteScenarios.length}</p>
          <p className="text-[11px] text-[var(--ink-muted)]">Padronização visual LA’BELLE</p>
        </div>
      </div>

      {/* Saved Projects + Version History */}
      <div className="rounded-2xl border border-[#E9DDF2] bg-[var(--surface-card)] p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-main)]">
              <FolderHeart className="h-4 w-4 text-[#9874B8]" />
              Minha Biblioteca LA’BELLE · Projetos & Versões
            </h3>
            <p className="text-xs text-[var(--ink-muted)]">
              Todas as criações são salvas permanentemente com histórico de versões restaurável.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[var(--ink-muted)]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar projeto..."
                className="rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)] py-1.5 pl-8 pr-3 text-xs"
              />
            </div>
            {(['ativos', 'favoritos', 'arquivados'] as const).map((fm) => (
              <button
                key={fm}
                type="button"
                onClick={() => setFilterMode(fm)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold capitalize ${
                  filterMode === fm
                    ? 'bg-[#9874B8] text-white'
                    : 'bg-[var(--surface-soft)] text-[var(--ink-muted)]'
                }`}
              >
                {fm}
              </button>
            ))}
          </div>
        </div>

        {filteredProjects.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#E9DDF2] bg-[var(--surface-soft)]/60 p-8 text-center">
            <p className="text-sm font-medium text-[var(--ink-main)]">Nenhum projeto neste filtro ainda.</p>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              Clique em "Salvar Projeto" em qualquer aba (Mockups 3D, Papelaria, Cadernetas ou Sublimação) para guardar versões aqui.
            </p>
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {filteredProjects.map((proj) => {
              const showHistory = expandedHistoryId === proj.id;
              return (
                <div
                  key={proj.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#E9DDF2] bg-[var(--surface-soft)]/70 p-3.5"
                >
                  <div>
                    <div className="mb-2.5 flex items-start justify-between gap-2">
                      <div>
                        <span className="inline-block rounded bg-[#E9DDF2] px-2 py-0.5 text-[10px] font-semibold uppercase text-[#39343D]">
                          {proj.type} · v{proj.currentVersion}
                        </span>
                        <h4 className="mt-1 text-xs font-semibold text-[var(--ink-main)]">{proj.title}</h4>
                        <p className="text-[10px] text-[var(--ink-muted)]">
                          Atualizado em {new Date(proj.updatedAt).toLocaleDateString('pt-BR')}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleFavoriteProject(proj.id)}
                        className={`rounded-lg p-1 ${
                          proj.favorite ? 'text-[#D8C2A0]' : 'text-[var(--ink-muted)]'
                        }`}
                        title="Favoritar"
                      >
                        <Star className="h-4 w-4" fill={proj.favorite ? 'currentColor' : 'none'} />
                      </button>
                    </div>

                    {proj.previewImageUrl && (
                      <div className="mb-3 overflow-hidden rounded-xl border border-[#E9DDF2] bg-white">
                        <img
                          src={proj.previewImageUrl}
                          alt={proj.title}
                          className="h-32 w-full object-contain p-1"
                        />
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const targetTab: StudioTabId =
                            proj.type === 'mockup'
                              ? 'mockups'
                              : proj.type === 'agenda' || proj.type === 'capa'
                                ? 'papelaria'
                                : proj.type === 'caderneta'
                                  ? 'cadernetas'
                                  : proj.type === 'sublimacao'
                                    ? 'sublimacao'
                                    : 'criar-arte';
                          onOpenProjectTab(targetTab, proj);
                        }}
                        className="flex-1 rounded-xl bg-[#9874B8] py-1.5 text-[11px] font-semibold text-white"
                      >
                        Abrir
                      </button>
                      <button
                        type="button"
                        onClick={() => setExpandedHistoryId(showHistory ? null : proj.id)}
                        className="rounded-xl border border-[#E9DDF2] bg-[var(--surface-card)] px-2 py-1.5 text-[11px] font-medium text-[var(--ink-main)]"
                        title="Histórico de versões"
                      >
                        <History className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDuplicateProject(proj.id)}
                        className="rounded-xl border border-[#E9DDF2] bg-[var(--surface-card)] p-1.5 text-[var(--ink-muted)] hover:text-[#9874B8]"
                        title="Duplicar"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onArchiveProject(proj.id)}
                        className="rounded-xl border border-[#E9DDF2] bg-[var(--surface-card)] p-1.5 text-[var(--ink-muted)] hover:text-amber-600"
                        title={proj.archived ? 'Desarquivar' : 'Arquivar'}
                      >
                        <Archive className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {showHistory && (
                      <div className="rounded-xl border border-[#E9DDF2] bg-[var(--surface-card)] p-2.5 text-[11px]">
                        <p className="mb-1.5 font-semibold text-[var(--ink-main)]">
                          Histórico ({proj.versions.length} {proj.versions.length === 1 ? 'versão' : 'versões'})
                        </p>
                        <div className="max-h-32 space-y-1 overflow-y-auto">
                          {proj.versions.map((v) => (
                            <div key={v.version} className="flex items-center justify-between gap-2">
                              <span className="truncate text-[var(--ink-muted)]">
                                v{v.version} · {v.note}
                              </span>
                              {v.version !== proj.currentVersion && (
                                <button
                                  type="button"
                                  onClick={() => onRestoreVersion(proj.id, v.version)}
                                  className="inline-flex shrink-0 items-center gap-0.5 font-semibold text-[#9874B8] hover:underline"
                                >
                                  <RotateCcw className="h-3 w-3" />
                                  Restaurar
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
