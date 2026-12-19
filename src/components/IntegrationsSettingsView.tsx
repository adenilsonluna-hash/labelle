import React, { useState } from 'react';
import {
  Check,
  Copy,
  Database,
  Download,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import type {
  ActivityLog,
  AiProviderStatus,
  StoreSettings,
} from '../types';
import { LaBelleLogo } from './LaBelleLogo';
import { apiFetch } from '../lib/apiClient';

interface IntegrationsSettingsViewProps {
  mode: 'catalogo' | 'integracoes' | 'configuracoes';
  settings: StoreSettings;
  providers: AiProviderStatus[];
  integrationsSummary: {
    whatsapp: { connected: boolean; authMethod: string; webhookPath: string };
    social: { instagramConnected: boolean; facebookConnected: boolean; authMethod: string };
    storage: { firestoreConnected: boolean; localMediaCount: number };
  };
  activityLogs: ActivityLog[];
  onUpdateSettings: (partial: Partial<StoreSettings>) => Promise<void>;
  onExportBackup: () => void;
  onOpenPublicCatalog: () => void;
}

export const IntegrationsSettingsView: React.FC<IntegrationsSettingsViewProps> = ({
  mode,
  settings,
  providers,
  integrationsSummary,
  activityLogs,
  onUpdateSettings,
  onExportBackup,
  onOpenPublicCatalog,
}) => {
  const [form, setForm] = useState<StoreSettings>(settings);
  const [savedMsg, setSavedMsg] = useState('');
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [testingKey, setTestingKey] = useState<string | null>(null);
  const [testMessages, setTestMessages] = useState<Record<string, string>>({});
  const [updateReport, setUpdateReport] = useState<{
    checkedAt: string;
    currentVersion: string;
    upToDate: boolean;
    checks: { area: string; status: string; detail: string }[];
  } | null>(null);
  const [checkingUpdates, setCheckingUpdates] = useState(false);

  const catalogUrl = typeof window !== 'undefined' ? window.location.origin : '';

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdateSettings(form);
    setSavedMsg('Configurações salvas e aplicadas em toda a plataforma.');
    setTimeout(() => setSavedMsg(''), 3000);
  };

  const handleUploadAsset = async (
    e: React.ChangeEvent<HTMLInputElement>,
    field: 'logoUrl' | 'coverImageUrl'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      const reader = new FileReader();
      const dataUrl = await new Promise<string>((resolve, reject) => {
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
        const updated = { ...form, [field]: data.url };
        setForm(updated);
        await onUpdateSettings({ [field]: data.url });
        setSavedMsg(
          field === 'logoUrl'
            ? 'Logo oficial LA’BELLE atualizada sem distorção.'
            : 'Imagem de capa do Catálogo Digital atualizada.'
        );
      }
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleTest = async (key: string) => {
    setTestingKey(key);
    try {
      const res = await apiFetch(`/api/integrations/test/${key}`, { method: 'POST' });
      const data = (await res.json()) as { message?: string };
      setTestMessages((prev) => ({ ...prev, [key]: data.message || 'Teste finalizado.' }));
    } catch {
      setTestMessages((prev) => ({ ...prev, [key]: 'Erro de rede ao testar.' }));
    } finally {
      setTestingKey(null);
    }
  };

  const handleCheckSystemUpdates = async () => {
    setCheckingUpdates(true);
    try {
      const res = await apiFetch('/api/system/check-updates');
      const data = await res.json();
      setUpdateReport(data);
    } finally {
      setCheckingUpdates(false);
    }
  };

  // --- VIEW 1: CATÁLOGO DIGITAL SETTINGS ---
  if (mode === 'catalogo') {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-editorial text-3xl font-semibold text-ink">
              Catálogo Digital Público
            </h1>
            <p className="text-sm text-ink-secondary">
              Configure a página de apresentação, links dos botões oficiais e compartilhe sua vitrine sem exigir login dos clientes.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenPublicCatalog}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand text-white text-xs font-semibold hover:bg-brand-hover whitespace-nowrap"
          >
            <ExternalLink className="w-4 h-4" />
            Abrir Vitrine Pública
          </button>
        </div>

        <div className="bg-surface border border-line rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-ink-secondary">Link Público do Catálogo</p>
            <p className="font-mono text-sm text-brand-ink break-all">{catalogUrl}</p>
          </div>
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(catalogUrl);
              } catch {
                // ignore
              }
              setCopiedUrl(true);
              setTimeout(() => setCopiedUrl(false), 1800);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-line-strong text-xs font-semibold text-brand-ink hover:bg-surface-alt whitespace-nowrap"
          >
            {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedUrl ? 'Link Copiado' : 'Copiar Link'}
          </button>
        </div>

        {savedMsg && (
          <div className="text-xs text-brand-ink bg-surface-soft border border-line-strong rounded-xl px-4 py-3">
            {savedMsg}
          </div>
        )}

        <form onSubmit={handleSave} className="bg-surface border border-line rounded-2xl p-6 space-y-4">
          <h2 className="font-editorial text-2xl font-semibold text-ink">
            Apresentação e Botões Configuráveis
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-ink-secondary mb-1">Slogan</label>
              <input
                type="text"
                value={form.slogan}
                onChange={(e) => setForm({ ...form, slogan: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-line-strong rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-secondary mb-1">
                WhatsApp Comercial (com DDI/DDD)
              </label>
              <input
                type="text"
                value={form.whatsappNumber}
                onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
                placeholder="5511999999999"
                className="w-full px-3.5 py-2 text-sm font-mono border border-line-strong rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-secondary mb-1">Link Instagram</label>
              <input
                type="url"
                value={form.instagramUrl}
                onChange={(e) => setForm({ ...form, instagramUrl: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-line-strong rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-secondary mb-1">Link Facebook</label>
              <input
                type="url"
                value={form.facebookUrl}
                onChange={(e) => setForm({ ...form, facebookUrl: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-line-strong rounded-lg"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-ink-secondary mb-1">
                Texto de Apresentação da Marca
              </label>
              <textarea
                rows={3}
                value={form.aboutText}
                onChange={(e) => setForm({ ...form, aboutText: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-line-strong rounded-lg"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-line-strong bg-surface-alt text-xs font-semibold text-brand-ink cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              {uploadingLogo ? 'Enviando...' : 'Trocar Imagem de Capa do Catálogo'}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => void handleUploadAsset(e, 'coverImageUrl')}
                className="hidden"
              />
            </label>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-brand text-white text-xs font-semibold hover:bg-brand-hover"
            >
              Salvar Vitrine
            </button>
          </div>
        </form>
      </div>
    );
  }

  // --- VIEW 2: CENTRAL DE INTEGRAÇÕES ---
  if (mode === 'integracoes') {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-editorial text-3xl font-semibold text-ink">
            Central de Integrações
          </h1>
          <p className="text-sm text-ink-secondary">
            Administre em um só lugar Inteligência Artificial, WhatsApp Business, Redes Sociais e Armazenamento.
          </p>
        </div>

        {/* AI Providers Group */}
        <section className="space-y-3">
          <h2 className="font-editorial text-2xl font-semibold text-ink">
            Inteligência Artificial
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {providers.map((p) => (
              <div key={p.id} className="bg-surface border border-line rounded-2xl p-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <strong className="text-sm text-ink">{p.name}</strong>
                  <span className={p.connected ? 'text-[#15803D] dark:text-[#6EE7B7] font-semibold' : 'text-ink-muted'}>
                    {p.connected ? 'Ativo' : 'Pendente'}
                  </span>
                </div>
                <p className="text-ink-secondary">{p.connectionType}</p>
                <p className="text-[11px] text-ink-muted">{p.limitsNote}</p>
                {testMessages[p.id] && (
                  <p className="text-[11px] text-brand-ink bg-surface-alt p-2 rounded-lg">
                    {testMessages[p.id]}
                  </p>
                )}
                <button
                  type="button"
                  disabled={testingKey === p.id}
                  onClick={() => void handleTest(p.id)}
                  className="px-3 py-1.5 rounded-lg border border-line-strong text-brand-ink font-semibold hover:bg-surface-alt"
                >
                  {testingKey === p.id ? 'Testando...' : 'Testar Conexão'}
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Attendance, Social & Storage */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-surface border border-line rounded-2xl p-5 space-y-2.5 text-xs">
            <h3 className="font-editorial text-xl font-semibold text-ink">Atendimento</h3>
            <p className="font-semibold text-ink">WhatsApp Business Cloud API</p>
            <p className="text-ink-secondary">{integrationsSummary.whatsapp.authMethod}</p>
            <p className="font-mono text-[11px] text-ink-muted">
              Status: {integrationsSummary.whatsapp.connected ? 'Conectado' : 'Pronto para credenciais'}
            </p>
            {testMessages.whatsapp && (
              <p className="text-[11px] text-brand-ink bg-surface-alt p-2 rounded-lg">
                {testMessages.whatsapp}
              </p>
            )}
            <button
              type="button"
              disabled={testingKey === 'whatsapp'}
              onClick={() => void handleTest('whatsapp')}
              className="px-3 py-1.5 rounded-lg border border-line-strong text-brand-ink font-semibold"
            >
              Testar WhatsApp
            </button>
          </div>

          <div className="bg-surface border border-line rounded-2xl p-5 space-y-2.5 text-xs">
            <h3 className="font-editorial text-xl font-semibold text-ink">Redes Sociais</h3>
            <p className="font-semibold text-ink">Instagram &amp; Facebook</p>
            <p className="text-ink-secondary">{integrationsSummary.social.authMethod}</p>
            <p className="text-[11px] text-ink-muted">
              Instagram: {integrationsSummary.social.instagramConnected ? 'Conectado' : 'Modo manual facilitado'} ·
              Facebook: {integrationsSummary.social.facebookConnected ? 'Conectado' : 'Modo manual facilitado'}
            </p>
          </div>

          <div className="bg-surface border border-line rounded-2xl p-5 space-y-2.5 text-xs">
            <h3 className="font-editorial text-xl font-semibold text-ink">Armazenamento</h3>
            <div className="flex items-center gap-1.5 font-semibold text-[#15803D] dark:text-[#6EE7B7]">
              <Database className="w-3.5 h-3.5" />
              Banco Firestore Persistente Ativo
            </div>
            <p className="text-ink-secondary">
              Mídias permanentes armazenadas no servidor: {integrationsSummary.storage.localMediaCount} arquivo(s).
            </p>
            <button
              type="button"
              onClick={onExportBackup}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-line-strong text-brand-ink font-semibold"
            >
              <Download className="w-3.5 h-3.5" />
              Gerar Backup Agora
            </button>
          </div>
        </section>
      </div>
    );
  }

  // --- VIEW 3: CONFIGURAÇÕES, SEGURANÇA, LGPD & ATUALIZAR SISTEMA ---
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-semibold text-ink">
            Configurações, Segurança &amp; LGPD
          </h1>
          <p className="text-sm text-ink-secondary">
            Logo oficial LA’BELLE, dados comerciais, política de retenção LGPD, backups e verificação de atualizações.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onExportBackup}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-line-strong bg-surface text-xs font-semibold text-brand-ink hover:bg-surface-alt"
          >
            <Download className="w-3.5 h-3.5" />
            Exportar Backup JSON
          </button>
          <button
            type="button"
            disabled={checkingUpdates}
            onClick={() => void handleCheckSystemUpdates()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand text-white text-xs font-semibold hover:bg-brand-hover"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checkingUpdates ? 'animate-spin' : ''}`} />
            ATUALIZAR SISTEMA
          </button>
        </div>
      </div>

      {savedMsg && (
        <div className="text-xs text-brand-ink bg-surface-soft border border-line-strong rounded-xl px-4 py-3">
          {savedMsg}
        </div>
      )}

      {/* System Update Report (Section 17) */}
      {updateReport && (
        <section className="bg-surface border border-line-strong rounded-2xl p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-editorial text-2xl font-semibold text-ink">
              Relatório de Atualização do Sistema (v{updateReport.currentVersion})
            </h2>
            <span className="text-xs font-semibold text-[#15803D] dark:text-[#6EE7B7]">
              {updateReport.upToDate ? 'Plataforma Atualizada' : 'Atualização Disponível'}
            </span>
          </div>
          <p className="text-xs text-ink-secondary">
            Verificado em {new Date(updateReport.checkedAt).toLocaleString('pt-BR')} · Nenhuma credencial ou dado foi alterado automaticamente.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
            {updateReport.checks.map((chk) => (
              <div key={chk.area} className="p-3.5 rounded-xl bg-surface-alt border border-line text-xs">
                <p className="font-semibold text-ink">
                  {chk.area} — <span className="text-brand-ink">{chk.status}</span>
                </p>
                <p className="text-ink-secondary mt-1">{chk.detail}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Brand Identity & Logo Upload */}
      <form onSubmit={handleSave} className="bg-surface border border-line rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line-subtle pb-4">
          <div className="space-y-1">
            <h2 className="font-editorial text-2xl font-semibold text-ink">
              Identidade Visual &amp; Logo Oficial
            </h2>
            <p className="text-xs text-ink-secondary">
              A logo oficial é preservada sem cortes ou distorções em todo o painel, catálogo e artes exportadas.
            </p>
          </div>
          <LaBelleLogo logoUrl={form.logoUrl} brandName={form.brandName} />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-line-strong bg-surface-alt text-xs font-semibold text-brand-ink cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            {uploadingLogo ? 'Enviando logo...' : 'Enviar Logo Oficial LA’BELLE (PNG/JPG)'}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => void handleUploadAsset(e, 'logoUrl')}
              className="hidden"
            />
          </label>
          {form.logoUrl && (
            <button
              type="button"
              onClick={() => {
                setForm({ ...form, logoUrl: '' });
                void onUpdateSettings({ logoUrl: '' });
              }}
              className="text-xs text-[#B91C1C] dark:text-[#F87171] hover:underline"
            >
              Usar monograma vetorial padrão
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1">Horário de Atendimento</label>
            <input
              type="text"
              value={form.businessHours}
              onChange={(e) => setForm({ ...form, businessHours: e.target.value })}
              className="w-full px-3.5 py-2 text-sm border border-line-strong rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1">Prazo de Produção Padrão</label>
            <input
              type="text"
              value={form.defaultProductionTime}
              onChange={(e) => setForm({ ...form, defaultProductionTime: e.target.value })}
              className="w-full px-3.5 py-2 text-sm border border-line-strong rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1">Formas de Pagamento</label>
            <input
              type="text"
              value={form.paymentMethods}
              onChange={(e) => setForm({ ...form, paymentMethods: e.target.value })}
              className="w-full px-3.5 py-2 text-sm border border-line-strong rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1">
              Política de Retenção LGPD (dias)
            </label>
            <input
              type="number"
              min={30}
              max={3650}
              value={form.lgpdRetentionDays}
              onChange={(e) =>
                setForm({ ...form, lgpdRetentionDays: Math.max(30, Number(e.target.value) || 365) })
              }
              className="w-full px-3.5 py-2 text-sm font-mono tabular-nums border border-line-strong rounded-lg"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-brand text-white text-xs font-semibold hover:bg-brand-hover"
          >
            Salvar Configurações
          </button>
        </div>
      </form>

      {/* LGPD & Activity Audit Log */}
      <section className="bg-surface border border-line rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-brand-kicker" />
          <h2 className="font-editorial text-2xl font-semibold text-ink">
            Segurança, LGPD &amp; Registro de Atividades
          </h2>
        </div>
        <p className="text-xs text-ink-secondary leading-relaxed">
          Dados pessoais de clientes (nome, telefone, e-mail e conversas) ficam isolados exclusivamente para administradores autenticados nas regras do Firestore e nunca são expostos no Catálogo Público.
        </p>

        <div className="divide-y divide-line-subtle text-xs">
          {activityLogs.slice(0, 12).map((log) => (
            <div key={log.id} className="py-2.5 flex items-center justify-between gap-4">
              <div>
                <span className="font-semibold text-ink">{log.action}</span>
                <span className="text-ink-secondary"> · {log.module} · {log.details}</span>
              </div>
              <span className="font-mono text-[11px] text-ink-muted shrink-0">
                {new Date(log.createdAt).toLocaleString('pt-BR')}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
