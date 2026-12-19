import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Baby,
  BookMarked,
  Download,
  Info,
  Layers,
  Save,
} from 'lucide-react';
import type { NotebookModelId, NotebookProjectConfig } from '../../types';
import { NOTEBOOK_MODEL_PRESETS } from '../../lib/plannerEngine';
import { exportNotebookPdf } from '../../lib/studioPdfExporter';

interface NotebooksStudioProps {
  onSendCoverTo3D: (coverDataUrl: string, productId: string, themeColor: string) => void;
  onSaveProject: (title: string, previewUrl: string, snapshotJson: string) => void;
  onNotify: (msg: string) => void;
}

function renderNotebookCoverPreview(config: NotebookProjectConfig): string {
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 1320;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  grad.addColorStop(0, config.secondaryColor);
  grad.addColorStop(1, '#FFFFFF');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Soft pastel clouds / bubbles
  ctx.fillStyle = `${config.themeColor}22`;
  ctx.beginPath();
  ctx.arc(190, 240, 180, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(780, 1080, 210, 0, Math.PI * 2);
  ctx.fill();

  // Champagne double frame
  ctx.strokeStyle = config.accentColor;
  ctx.lineWidth = 6;
  ctx.strokeRect(72, 72, canvas.width - 144, canvas.height - 144);
  ctx.strokeStyle = `${config.themeColor}66`;
  ctx.lineWidth = 2;
  ctx.strokeRect(92, 92, canvas.width - 184, canvas.height - 184);

  // Center medallion
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(140, 340, canvas.width - 280, 560, 40);
  ctx.fill();
  ctx.strokeStyle = config.accentColor;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = config.themeColor;
  ctx.font = '600 34px Inter, sans-serif';
  ctx.fillText(config.title.slice(0, 34), canvas.width / 2, 460);

  ctx.fillStyle = '#39343D';
  ctx.font = '700 84px Georgia, serif';
  ctx.fillText(config.childOrOwnerName || 'Personalizado', canvas.width / 2, 610);

  ctx.fillStyle = '#817A86';
  ctx.font = 'italic 30px Georgia, serif';
  ctx.fillText(config.subtitle.slice(0, 44), canvas.width / 2, 740);

  ctx.fillStyle = config.themeColor;
  ctx.font = '600 26px Georgia, serif';
  ctx.fillText('LA’BELLE · Arte & Personalizados', canvas.width / 2, 1140);

  return canvas.toDataURL('image/png');
}

export const NotebooksStudio: React.FC<NotebooksStudioProps> = ({
  onSendCoverTo3D,
  onSaveProject,
  onNotify,
}) => {
  const [selectedModel, setSelectedModel] = useState<NotebookModelId>('caderneta-saude-bebe');
  const [config, setConfig] = useState<NotebookProjectConfig>(
    () => NOTEBOOK_MODEL_PRESETS['caderneta-saude-bebe'].defaultConfig
  );

  const presetMeta = NOTEBOOK_MODEL_PRESETS[selectedModel];

  const totalPages = useMemo(() => {
    const sectionsTotal = config.sections
      .filter((s) => s.enabled)
      .reduce((acc, s) => acc + Math.max(1, s.pages), 0);
    return 1 + sectionsTotal + Math.max(0, config.extraNotesPages);
  }, [config]);

  const coverPreviewUrl = useMemo(() => renderNotebookCoverPreview(config), [config]);

  const handleSelectModel = (modelId: NotebookModelId) => {
    setSelectedModel(modelId);
    setConfig({
      ...NOTEBOOK_MODEL_PRESETS[modelId].defaultConfig,
      sections: NOTEBOOK_MODEL_PRESETS[modelId].defaultConfig.sections.map((s) => ({ ...s })),
    });
  };

  const moveSection = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= config.sections.length) return;
    const next = [...config.sections];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    setConfig((p) => ({ ...p, sections: next }));
  };

  const handleExportPdf = () => {
    const { fileName, totalPages: exported } = exportNotebookPdf(config, Boolean(presetMeta.isHealthEditorial));
    onNotify(`PDF da caderneta gerado com ${exported} páginas (${fileName}).`);
  };

  const handleSendTo3D = () => {
    const targetProdId =
      selectedModel === 'caderneta-escolar'
        ? 'caderneta-escolar'
        : selectedModel === 'livro-recordacoes'
          ? 'livro-mensagens'
          : 'caderneta-saude-bebe';
    onSendCoverTo3D(coverPreviewUrl, targetProdId, config.themeColor);
  };

  return (
    <div className="space-y-5">
      {/* Model Picker Strip */}
      <div className="rounded-2xl border border-[#E9DDF2] bg-[var(--surface-card)] p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-main)]">
              <Baby className="h-4 w-4 text-[#9874B8]" />
              Criador Modular de Cadernetas e Cadernos
            </h3>
            <p className="text-xs text-[var(--ink-muted)]">
              Monte capa e miolo por blocos, organize a ordem das seções e exporte o PDF pronto para encadernação.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleSendTo3D}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)] px-3 py-2 text-xs font-semibold text-[var(--ink-main)] hover:bg-[#E9DDF2]"
            >
              <Layers className="h-3.5 w-3.5 text-[#9874B8]" />
              Ver no Mockup 3D
            </button>
            <button
              type="button"
              onClick={() =>
                onSaveProject(
                  `${config.title} · ${config.childOrOwnerName}`,
                  coverPreviewUrl,
                  JSON.stringify(config)
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8C2A0] bg-[var(--surface-soft)] px-3 py-2 text-xs font-semibold text-[var(--ink-main)]"
            >
              <Save className="h-3.5 w-3.5" />
              Salvar
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#9874B8] px-4 py-2 text-xs font-semibold text-white hover:opacity-95"
            >
              <Download className="h-4 w-4" />
              Gerar PDF ({totalPages} págs)
            </button>
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {(Object.keys(NOTEBOOK_MODEL_PRESETS) as NotebookModelId[]).map((id) => {
            const item = NOTEBOOK_MODEL_PRESETS[id];
            const active = selectedModel === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleSelectModel(id)}
                className={`rounded-xl border p-3 text-left transition ${
                  active
                    ? 'border-[#9874B8] bg-[#F5EFF9] dark:bg-[#9874B8]/20'
                    : 'border-[#E9DDF2] bg-[var(--surface-soft)]/70 hover:border-[#9874B8]/60'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-main)]">
                  <BookMarked className="h-3.5 w-3.5 text-[#9874B8]" />
                  {item.label}
                </div>
                <p className="mt-1 text-[11px] text-[var(--ink-muted)]">{item.description}</p>
              </button>
            );
          })}
        </div>
      </div>

      {presetMeta.isHealthEditorial && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-[#D8C2A0] bg-[#FBF7F1] px-4 py-3 text-xs text-[#594735] dark:bg-[#2A2231] dark:text-[#EAD8BE]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#9874B8]" />
          <p>
            <strong>Aviso Editorial LA’BELLE:</strong> Este modelo gera capas e folhas editoriais personalizáveis para acompanhamento e organização familiar (consultas, lembretes, crescimento e memórias). Ele não substitui nem reproduz documentos clínicos oficiais do Ministério da Saúde.
          </p>
        </div>
      )}

      {/* Main Workspace: Config + Sections | Live Cover & Structure Preview */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4 rounded-2xl border border-[#E9DDF2] bg-[var(--surface-card)] p-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-medium text-[var(--ink-main)]">
              Título da Caderneta / Caderno
              <input
                type="text"
                value={config.title}
                onChange={(e) => setConfig((p) => ({ ...p, title: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)] px-3 py-2 text-xs"
              />
            </label>
            <label className="text-xs font-medium text-[var(--ink-main)]">
              Nome do Bebê / Aluno / Cliente
              <input
                type="text"
                value={config.childOrOwnerName}
                onChange={(e) => setConfig((p) => ({ ...p, childOrOwnerName: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)] px-3 py-2 text-xs"
              />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <label className="sm:col-span-2 text-xs font-medium text-[var(--ink-main)]">
              Subtítulo / Frase Afetiva
              <input
                type="text"
                value={config.subtitle}
                onChange={(e) => setConfig((p) => ({ ...p, subtitle: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)] px-3 py-2 text-xs"
              />
            </label>
            <label className="text-xs font-medium text-[var(--ink-main)]">
              Formato
              <select
                value={config.formatId}
                onChange={(e) => {
                  const fmt = e.target.value as 'A5' | 'A6';
                  setConfig((p) => ({
                    ...p,
                    formatId: fmt,
                    widthMm: fmt === 'A5' ? 148 : 105,
                    heightMm: fmt === 'A5' ? 210 : 148,
                  }));
                }}
                className="mt-1 w-full rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)] px-2.5 py-2 text-xs"
              >
                <option value="A5">A5 (148 × 210 mm)</option>
                <option value="A6">A6 (105 × 148 mm)</option>
              </select>
            </label>
            <label className="text-xs font-medium text-[var(--ink-main)]">
              Cor Tema
              <input
                type="color"
                value={config.themeColor}
                onChange={(e) => setConfig((p) => ({ ...p, themeColor: e.target.value }))}
                className="mt-1 h-9 w-full cursor-pointer rounded-xl border border-[#E9DDF2] bg-transparent"
              />
            </label>
          </div>

          {/* Modular Reorderable Sections */}
          <div className="pt-2">
            <div className="mb-2.5 flex items-center justify-between">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                Seções Internas do Miolo (ative, reordene e defina páginas)
              </h4>
              <span className="text-xs font-semibold text-[#9874B8]">{totalPages} páginas totais</span>
            </div>

            <div className="space-y-2">
              {config.sections.map((sec, idx) => (
                <div
                  key={sec.id}
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3 py-2.5 transition ${
                    sec.enabled
                      ? 'border-[#E9DDF2] bg-[var(--surface-soft)]/70'
                      : 'border-dashed border-[#E9DDF2] opacity-55'
                  }`}
                >
                  <label className="flex flex-1 items-start gap-2.5">
                    <input
                      type="checkbox"
                      checked={sec.enabled}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setConfig((p) => ({
                          ...p,
                          sections: p.sections.map((s) => (s.id === sec.id ? { ...s, enabled: checked } : s)),
                        }));
                      }}
                      className="mt-0.5 accent-[#9874B8]"
                    />
                    <span>
                      <span className="block text-xs font-semibold text-[var(--ink-main)]">{sec.title}</span>
                      <span className="block text-[11px] text-[var(--ink-muted)]">{sec.subtitle}</span>
                    </span>
                  </label>

                  <div className="flex items-center gap-2">
                    <label className="flex items-center gap-1 text-[11px] text-[var(--ink-muted)]">
                      Págs:
                      <input
                        type="number"
                        min={1}
                        max={60}
                        value={sec.pages}
                        onChange={(e) => {
                          const val = Math.max(1, Math.min(60, Number(e.target.value) || 1));
                          setConfig((p) => ({
                            ...p,
                            sections: p.sections.map((s) => (s.id === sec.id ? { ...s, pages: val } : s)),
                          }));
                        }}
                        className="w-14 rounded-lg border border-[#E9DDF2] bg-[var(--surface-card)] px-2 py-1 text-center text-xs font-semibold text-[var(--ink-main)]"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => moveSection(idx, -1)}
                      disabled={idx === 0}
                      className="rounded-lg border border-[#E9DDF2] bg-[var(--surface-card)] p-1 text-[var(--ink-muted)] disabled:opacity-30"
                      title="Subir seção"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveSection(idx, 1)}
                      disabled={idx === config.sections.length - 1}
                      className="rounded-lg border border-[#E9DDF2] bg-[var(--surface-card)] p-1 text-[var(--ink-muted)] disabled:opacity-30"
                      title="Descer seção"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)] px-3 py-2.5 text-xs">
              <label className="flex items-center gap-2 font-medium text-[var(--ink-main)]">
                <input
                  type="checkbox"
                  checked={config.includePageNumbers}
                  onChange={(e) => setConfig((p) => ({ ...p, includePageNumbers: e.target.checked }))}
                />
                Incluir numeração automática
              </label>
              <label className="flex items-center gap-2 font-medium text-[var(--ink-main)]">
                Páginas extras pautadas:
                <input
                  type="number"
                  min={0}
                  max={40}
                  value={config.extraNotesPages}
                  onChange={(e) => setConfig((p) => ({ ...p, extraNotesPages: Number(e.target.value) || 0 }))}
                  className="w-16 rounded-lg border border-[#E9DDF2] bg-[var(--surface-card)] px-2 py-1 text-center text-xs"
                />
              </label>
            </div>
          </div>
        </div>

        {/* Right: Live Cover Preview */}
        <div className="flex flex-col items-center justify-between rounded-2xl border border-[#E9DDF2] bg-[var(--surface-card)] p-4">
          <div className="w-full text-center">
            <p className="text-xs font-semibold text-[var(--ink-main)]">Prévia da Capa & Folha de Rosto</p>
            <p className="text-[11px] text-[var(--ink-muted)]">
              {config.widthMm} × {config.heightMm} mm · {totalPages} páginas prontas para encadernar
            </p>
          </div>
          <div className="my-4 overflow-hidden rounded-xl border border-[#E9DDF2] bg-[var(--surface-soft)] p-3">
            <img
              src={coverPreviewUrl}
              alt="Prévia da capa da caderneta"
              className="mx-auto max-h-[360px] w-auto rounded-lg shadow-lg"
            />
          </div>
          <button
            type="button"
            onClick={handleExportPdf}
            className="w-full rounded-xl bg-[#9874B8] py-2.5 text-xs font-semibold text-white hover:opacity-95"
          >
            Baixar PDF Completo da Caderneta
          </button>
        </div>
      </div>
    </div>
  );
};
