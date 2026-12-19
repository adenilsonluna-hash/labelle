import React, { useMemo, useState } from 'react';
import {
  Bot,
  Check,
  Copy,
  ImagePlus,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react';
import type {
  AiChatSession,
  AiProviderId,
  AiProviderStatus,
  AiUsageLog,
  Product,
  StoreSettings,
} from '../types';
import { formatBRL, getEffectivePrice } from '../lib/catalogUtils';
import { apiFetch } from '../lib/apiClient';

interface AiCentralViewProps {
  settings: StoreSettings;
  products: Product[];
  providers: AiProviderStatus[];
  usageLogs: AiUsageLog[];
  chatSessions: AiChatSession[];
  lastRefreshAt: string | null;
  onUpdateSettings: (partial: Partial<StoreSettings>) => Promise<void>;
  onRefreshProviders: () => Promise<string[]>;
  onToggleProvider: (providerId: AiProviderId, enabled: boolean) => Promise<void>;
  onRecordAiUsage: (entry: Omit<AiUsageLog, 'id' | 'createdAt'>) => Promise<void>;
  onSaveChatSession: (session: AiChatSession) => Promise<void>;
}

const FREE_STRATEGY_ROWS = [
  { task: 'Legendas e textos', strategy: 'Modelo gratuito de linguagem (Gemini 4 Flash / Cloudflare Llama)' },
  { task: 'Descrições de produtos', strategy: 'Modelo gratuito de linguagem' },
  { task: 'Respostas comerciais', strategy: 'Modelo gratuito com dados reais do catálogo' },
  { task: 'Planejamento de campanhas', strategy: 'Modelo gratuito de linguagem' },
  { task: 'Análise de produtos (visão)', strategy: 'Modelo multimodal gratuito (Gemini 4 Flash / Ollama LLaVA)' },
  { task: 'Criação de imagens', strategy: 'Cloudflare FLUX gratuito ou Direção Criativa Gratuita no Editor' },
  { task: 'Edição / Alta resolução', strategy: 'Nano Banana / OpenAI somente mediante autorização' },
];

const QUICK_PROMPTS = [
  'Crie uma campanha para minhas agendas personalizadas.',
  'Crie uma legenda elegante para Instagram destacando ofertas da semana.',
  'Qual produto do catálogo posso destacar nesta semana?',
  'Prepare uma resposta acolhedora para uma cliente perguntando sobre prazo e pagamento.',
];

export const AiCentralView: React.FC<AiCentralViewProps> = ({
  settings,
  products,
  providers,
  usageLogs,
  chatSessions,
  lastRefreshAt,
  onUpdateSettings,
  onRefreshProviders,
  onToggleProvider,
  onRecordAiUsage,
  onSaveChatSession,
}) => {
  const [activeTab, setActiveTab] = useState<'chat' | 'provedores' | 'consumo'>('chat');
  const [selectedModel, setSelectedModel] = useState<string>('auto');
  const [activeSessionId, setActiveSessionId] = useState<string>(
    chatSessions[0]?.id || 'chat-principal'
  );
  const [inputText, setInputText] = useState('');
  const [attachedImage, setAttachedImage] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState('');
  const [paidConfirmPending, setPaidConfirmPending] = useState<string | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);

  const [testingProvider, setTestingProvider] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<Record<string, { ok: boolean; message: string }>>({});
  const [refreshing, setRefreshing] = useState(false);
  const [refreshReport, setRefreshReport] = useState<string[]>([]);

  const activeSession: AiChatSession = useMemo(() => {
    const found = chatSessions.find((s) => s.id === activeSessionId);
    if (found) return found;
    return {
      id: activeSessionId,
      title: 'Nova Conversa LA’BELLE',
      providerMode: 'auto',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      messages: [],
    };
  }, [chatSessions, activeSessionId]);

  const catalogSummary = useMemo(
    () =>
      products
        .filter((p) => p.active)
        .map(
          (p) =>
            `- ${p.name} (${p.category}): ${formatBRL(getEffectivePrice(p))}${
              p.promoPrice && p.promoPrice < p.price ? ` (de ${formatBRL(p.price)})` : ''
            } | Prazo: ${p.productionTime} | ${p.description}`
        )
        .join('\n'),
    [products]
  );

  const availableModels = useMemo(
    () => providers.filter((p) => p.connected && p.enabled).flatMap((p) => p.models),
    [providers]
  );

  const todayCount = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return usageLogs.filter((l) => l.createdAt.startsWith(today)).length;
  }, [usageLogs]);

  const monthCount = useMemo(() => {
    const month = new Date().toISOString().slice(0, 7);
    return usageLogs.filter((l) => l.createdAt.startsWith(month)).length;
  }, [usageLogs]);

  const totalEstimatedUsd = useMemo(
    () => usageLogs.reduce((acc, l) => acc + (l.estimatedCostUsd || 0), 0),
    [usageLogs]
  );

  const handleAttachPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setAttachedImage(String(reader.result));
    reader.readAsDataURL(file);
  };

  const sendMessage = async (textToSend: string, paidConfirmedByUser = false) => {
    const trimmed = textToSend.trim();
    if (!trimmed || sending) return;
    setChatError('');
    setPaidConfirmPending(null);
    setSending(true);

    const userMsg = {
      id: `msg-u-${Date.now()}`,
      role: 'user' as const,
      text: trimmed,
      imageUrl: attachedImage || undefined,
      createdAt: new Date().toISOString(),
    };

    const updatedMessages = [...activeSession.messages, userMsg];
    const nextSession: AiChatSession = {
      ...activeSession,
      title:
        activeSession.messages.length === 0 ? trimmed.slice(0, 48) : activeSession.title,
      providerMode: selectedModel,
      updatedAt: new Date().toISOString(),
      messages: updatedMessages,
    };

    try {
      const res = await apiFetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: activeSession.messages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
          catalogSummary,
          preferredModelId: selectedModel,
          imageDataUrl: attachedImage || undefined,
          policy: {
            freeModeOnly: settings.freeModeOnly,
            allowPaidWithConfirm: settings.allowPaidWithConfirm,
            paidConfirmedByUser,
            dailyUsageCount: todayCount,
            dailyLimit: settings.dailyAiLimit,
            monthlyUsageCount: monthCount,
            monthlyLimit: settings.monthlyAiLimit,
          },
        }),
      });
      const data = (await res.json()) as {
        reply?: string;
        providerUsed?: string;
        modelUsed?: string;
        modelName?: string;
        tier?: 'gratuito' | 'premium' | 'local';
        estimatedCostUsd?: number;
        error?: string;
        blocked?: boolean;
        requiresPaidConfirmation?: boolean;
      };

      if (!res.ok) {
        if (data.requiresPaidConfirmation) {
          setPaidConfirmPending(trimmed);
        }
        setChatError(data.error || 'Não foi possível processar sua solicitação.');
        await onRecordAiUsage({
          provider: data.providerUsed || 'router',
          model: data.modelUsed || selectedModel,
          tier: data.tier || 'gratuito',
          taskType: attachedImage ? 'Análise de imagem' : 'Chat IA',
          estimatedCostUsd: 0,
          status: data.blocked ? 'bloqueado' : 'erro',
          summary: (data.error || 'Bloqueado pela política de custos').slice(0, 200),
        });
        return;
      }

      const assistantMsg = {
        id: `msg-a-${Date.now()}`,
        role: 'assistant' as const,
        text: data.reply || '',
        providerUsed: data.providerUsed,
        modelUsed: data.modelName || data.modelUsed,
        createdAt: new Date().toISOString(),
      };

      const finalSession: AiChatSession = {
        ...nextSession,
        messages: [...updatedMessages, assistantMsg],
        updatedAt: new Date().toISOString(),
      };

      await onSaveChatSession(finalSession);
      await onRecordAiUsage({
        provider: data.providerUsed || 'google',
        model: data.modelUsed || 'gemini-4-hydrogen',
        tier: data.tier || 'gratuito',
        taskType: attachedImage ? 'Análise multimodal' : 'Chat com catálogo',
        estimatedCostUsd: data.estimatedCostUsd || 0,
        status: 'sucesso',
        summary: trimmed.slice(0, 140),
      });

      setInputText('');
      setAttachedImage(null);
    } catch {
      setChatError('Erro de conexão com o AI Gateway interno.');
    } finally {
      setSending(false);
    }
  };

  const handleTestProvider = async (providerId: string) => {
    setTestingProvider(providerId);
    try {
      const res = await apiFetch(`/api/integrations/test/${providerId}`, { method: 'POST' });
      const data = (await res.json()) as { ok: boolean; message: string };
      setTestResults((prev) => ({ ...prev, [providerId]: data }));
    } catch {
      setTestResults((prev) => ({
        ...prev,
        [providerId]: { ok: false, message: 'Falha de rede ao testar conexão.' },
      }));
    } finally {
      setTestingProvider(null);
    }
  };

  const handleRefreshCatalog = async () => {
    setRefreshing(true);
    try {
      const report = await onRefreshProviders();
      setRefreshReport(report);
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-semibold text-ink">
            Central de Inteligência Artificial
          </h1>
          <p className="text-sm text-ink-secondary">
            AI Gateway multimodelos com prioridade obrigatória para recursos gratuitos e controle total de cotas.
          </p>
        </div>

        <div className="inline-flex items-center p-1 bg-surface-track rounded-xl self-start">
          {(
            [
              { id: 'chat', label: 'Chat com IA' },
              { id: 'provedores', label: 'Conectar Minhas IAs' },
              { id: 'consumo', label: 'Consumo e Economia' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                activeTab === t.id
                  ? 'bg-surface text-ink shadow-xs'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Free Mode Status Strip */}
      <div className="bg-surface border border-line rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-brand-kicker shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-ink">
              {settings.freeModeOnly
                ? 'MODO 100% GRATUITO ATIVADO'
                : 'Modo Híbrido (Gratuito Prioritário + Premium sob confirmação)'}
            </p>
            <p className="text-xs text-ink-secondary">
              {settings.freeModeOnly
                ? 'Somente modelos com cota gratuita ou locais são executados. Chamadas pagas ficam bloqueadas automaticamente.'
                : 'O roteador ainda escolhe IAs gratuitas primeiro e exige sua confirmação antes de qualquer chamada paga.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void onUpdateSettings({ freeModeOnly: !settings.freeModeOnly })}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            settings.freeModeOnly
              ? 'bg-brand text-white hover:bg-brand-hover'
              : 'border border-line-strong text-brand-ink hover:bg-surface-alt'
          }`}
        >
          {settings.freeModeOnly ? 'Modo Gratuito: LIGADO' : 'Ativar Modo 100% Gratuito'}
        </button>
      </div>

      {/* TAB 1: INTERNAL AI CHAT */}
      {activeTab === 'chat' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Conversation History Sidebar */}
          <aside className="lg:col-span-3 bg-surface border border-line rounded-2xl p-4 flex flex-col gap-3">
            <button
              type="button"
              onClick={() => {
                const newId = `chat-${Date.now()}`;
                setActiveSessionId(newId);
                setChatError('');
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-brand text-white text-xs font-semibold hover:bg-brand-hover whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Nova Conversa
            </button>

            <div className="space-y-1 max-h-[420px] overflow-y-auto">
              {chatSessions.length === 0 ? (
                <p className="text-xs text-ink-muted p-2">
                  Suas conversas salvas aparecerão aqui.
                </p>
              ) : (
                chatSessions.map((sess) => (
                  <button
                    key={sess.id}
                    type="button"
                    onClick={() => setActiveSessionId(sess.id)}
                    className={`w-full text-left px-3 py-2.5 rounded-lg text-xs transition-colors ${
                      activeSession.id === sess.id
                        ? 'bg-surface-soft text-brand-ink font-semibold'
                        : 'text-ink-secondary hover:bg-surface-alt'
                    }`}
                  >
                    <p className="truncate">{sess.title}</p>
                    <p className="text-[11px] text-ink-muted mt-0.5">
                      {sess.messages.length} msgs
                    </p>
                  </button>
                ))
              )}
            </div>
          </aside>

          {/* Main Chat Workspace */}
          <div className="lg:col-span-9 bg-surface border border-line rounded-2xl flex flex-col min-h-[540px]">
            <div className="p-4 border-b border-line-subtle flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Bot className="w-4 h-4 text-brand-kicker" />
                <span className="text-sm font-semibold text-ink">
                  Chat Integrado com Catálogo LA’BELLE ({products.filter((p) => p.active).length} produtos ativos)
                </span>
              </div>

              <select
                aria-label="Selecionar modelo de IA"
                value={selectedModel}
                onChange={(e) => setSelectedModel(e.target.value)}
                className="px-3 py-1.5 text-xs border border-line-strong rounded-lg bg-surface-alt text-brand-ink font-medium"
              >
                <option value="auto">IA Automática — Escolha Inteligente (Gratuito primeiro)</option>
                {availableModels
                  .filter((m) => m.capabilities.includes('text') || m.capabilities.includes('vision'))
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.tier})
                    </option>
                  ))}
              </select>
            </div>

            <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[420px]">
              {activeSession.messages.length === 0 ? (
                <div className="space-y-4 py-6">
                  <div className="text-center space-y-1">
                    <Sparkles className="w-6 h-6 text-brand-kicker mx-auto" />
                    <p className="font-editorial text-2xl font-semibold text-ink">
                      Como posso ajudar sua marca hoje?
                    </p>
                    <p className="text-xs text-ink-secondary">
                      Consulto os preços, prazos e produtos reais da LA’BELLE e posso analisar fotografias enviadas.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {QUICK_PROMPTS.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => void sendMessage(q)}
                        className="text-left p-3 rounded-xl border border-line hover:border-brand/60 hover:bg-surface-alt text-xs text-ink-secondary transition-colors"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                activeSession.messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                        msg.role === 'user'
                          ? 'bg-brand text-white'
                          : 'bg-surface-alt border border-line text-ink'
                      }`}
                    >
                      {msg.imageUrl && (
                        <img
                          src={msg.imageUrl}
                          alt="Anexo enviado"
                          className="max-h-40 rounded-lg mb-2 object-contain"
                        />
                      )}
                      {msg.text}
                    </div>
                    <div className="flex items-center gap-3 mt-1 px-1 text-[11px] text-ink-muted">
                      {msg.modelUsed && <span>{msg.modelUsed}</span>}
                      {msg.role === 'assistant' && (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(msg.text);
                            } catch {
                              // ignore
                            }
                            setCopiedMsgId(msg.id);
                            setTimeout(() => setCopiedMsgId(null), 1800);
                          }}
                          className="inline-flex items-center gap-1 text-brand-kicker hover:underline"
                        >
                          {copiedMsgId === msg.id ? (
                            <>
                              <Check className="w-3 h-3" /> Copiado
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" /> Copiar
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}

              {sending && (
                <div className="text-xs text-brand-kicker px-2">
                  Consultando roteador inteligente de IA...
                </div>
              )}
            </div>

            {chatError && (
              <div className="mx-4 mb-2 p-3 rounded-xl bg-[#FEF2F2] dark:bg-[#3A161D] border border-[#FECACA] dark:border-[#7F1D1D] text-xs text-[#991B1B] dark:text-[#FCA5A5] flex flex-wrap items-center justify-between gap-2">
                <span>{chatError}</span>
                {paidConfirmPending && (
                  <button
                    type="button"
                    onClick={() => void sendMessage(paidConfirmPending, true)}
                    className="px-3 py-1 rounded-md bg-[#991B1B] text-white font-semibold"
                  >
                    Autorizar esta chamada paga
                  </button>
                )}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage(inputText);
              }}
              className="p-4 border-t border-line-subtle space-y-2"
            >
              {attachedImage && (
                <div className="flex items-center gap-2 text-xs text-brand-ink">
                  <img
                    src={attachedImage}
                    alt="Prévia da foto anexada"
                    className="w-10 h-10 rounded object-cover border border-line-strong"
                  />
                  <span>Fotografia anexada para análise multimodal</span>
                  <button
                    type="button"
                    onClick={() => setAttachedImage(null)}
                    className="text-[#B91C1C] dark:text-[#F87171] hover:underline ml-auto"
                  >
                    Remover
                  </button>
                </div>
              )}
              <div className="flex items-center gap-2">
                <label
                  title="Anexar fotografia para análise"
                  className="p-2.5 rounded-xl border border-line-strong text-ink-secondary hover:bg-surface-alt cursor-pointer shrink-0"
                >
                  <ImagePlus className="w-4 h-4" />
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleAttachPhoto}
                    className="hidden"
                  />
                </label>
                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="Peça uma campanha, legenda, análise de foto ou resposta para cliente..."
                  aria-label="Mensagem para o Chat de IA"
                  className="flex-1 px-3.5 py-2.5 text-sm border border-line-strong rounded-xl focus:outline-none focus:border-brand"
                />
                <button
                  type="submit"
                  disabled={sending || !inputText.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-brand text-white text-sm font-semibold hover:bg-brand-hover disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <Send className="w-4 h-4" />
                  Enviar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TAB 2: CONECTAR MINHAS IAs */}
      {activeTab === 'provedores' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-editorial text-2xl font-semibold text-ink">
                Conectar Minhas Inteligências Artificiais
              </h2>
              <p className="text-xs text-ink-secondary">
                Credenciais permanecem criptografadas no ambiente do servidor (Settings &gt; Secrets), nunca expostas no navegador.
                {lastRefreshAt && ` · Última sincronização: ${new Date(lastRefreshAt).toLocaleString('pt-BR')}`}
              </p>
            </div>
            <button
              type="button"
              disabled={refreshing}
              onClick={handleRefreshCatalog}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-line-strong bg-surface text-xs font-semibold text-brand-ink hover:bg-surface-alt whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              ATUALIZAR MODELOS E SERVIÇOS
            </button>
          </div>

          {refreshReport.length > 0 && (
            <div className="bg-surface-alt border border-line rounded-xl p-4 space-y-1 text-xs text-brand-ink">
              <p className="font-semibold">Relatório de atualização de modelos:</p>
              {refreshReport.map((line, i) => (
                <p key={i}>• {line}</p>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {providers.map((prov) => {
              const testRes = testResults[prov.id];
              return (
                <div
                  key={prov.id}
                  className="bg-surface border border-line rounded-2xl p-5 space-y-4 flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-base font-semibold text-ink">{prov.name}</h3>
                        <p className="text-xs text-ink-secondary mt-0.5">{prov.description}</p>
                      </div>
                      <span
                        className={`text-xs font-semibold whitespace-nowrap ${
                          prov.connected ? 'text-[#15803D] dark:text-[#6EE7B7]' : 'text-ink-muted'
                        }`}
                      >
                        {prov.connected ? 'Conectado' : 'Não conectado'}
                      </span>
                    </div>

                    <div className="text-xs text-ink-secondary space-y-1 border-t border-line-subtle pt-3">
                      <p>
                        <strong className="text-ink">Categoria:</strong> {prov.tierSummary}
                      </p>
                      <p>
                        <strong className="text-ink">Conexão:</strong> {prov.connectionType}
                      </p>
                      <p>
                        <strong className="text-ink">Cota &amp; Regras:</strong> {prov.freeQuotaInfo}
                      </p>
                      <p className="font-mono text-[11px] text-ink-muted">
                        Variável no servidor: {prov.envVarHint}
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold text-ink">
                        Modelos disponíveis ({prov.models.length}):
                      </p>
                      <div className="divide-y divide-line-subtle border border-line-subtle rounded-xl px-3">
                        {prov.models.map((m) => (
                          <div
                            key={m.id}
                            className="py-2 flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-medium text-ink truncate">{m.name}</p>
                              <p className="text-[11px] text-ink-muted">
                                {m.capabilities.join(' · ')} · {m.tier}
                              </p>
                            </div>
                            <span className="font-mono tabular-nums text-[11px] text-brand-ink shrink-0">
                              {m.estimatedCostPerReqUsd === 0
                                ? 'Gratuito'
                                : `~US$ ${m.estimatedCostPerReqUsd.toFixed(3)}`}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {testRes && (
                      <p
                        className={`text-xs p-2.5 rounded-lg ${
                          testRes.ok
                            ? 'bg-[#F0FDF4] dark:bg-[#122D21] text-[#166534] dark:text-[#6EE7B7] border border-[#BBF7D0] dark:border-[#1E4D38]'
                            : 'bg-[#FEF2F2] dark:bg-[#3A161D] text-[#991B1B] dark:text-[#FCA5A5] border border-[#FECACA] dark:border-[#7F1D1D]'
                        }`}
                      >
                        {testRes.message}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-line-subtle">
                    <button
                      type="button"
                      disabled={testingProvider === prov.id}
                      onClick={() => void handleTestProvider(prov.id)}
                      className="px-3.5 py-2 rounded-lg border border-line-strong text-xs font-semibold text-brand-ink hover:bg-surface-alt whitespace-nowrap"
                    >
                      {testingProvider === prov.id ? 'Testando...' : 'Testar Conexão'}
                    </button>
                    {prov.connected && (
                      <button
                        type="button"
                        onClick={() => void onToggleProvider(prov.id, !prov.enabled)}
                        className="px-3.5 py-2 rounded-lg text-xs font-medium text-ink-secondary hover:bg-surface-alt whitespace-nowrap"
                      >
                        {prov.enabled ? 'Pausar no Roteador' : 'Reativar no Roteador'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: CONSUMO E ECONOMIA DE IA */}
      {activeTab === 'consumo' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-surface border border-line rounded-xl p-5">
              <p className="text-xs text-ink-muted">Requisições hoje</p>
              <p className="font-mono tabular-nums text-2xl font-semibold text-ink mt-1">
                {todayCount} / {settings.dailyAiLimit}
              </p>
            </div>
            <div className="bg-surface border border-line rounded-xl p-5">
              <p className="text-xs text-ink-muted">Requisições no mês</p>
              <p className="font-mono tabular-nums text-2xl font-semibold text-ink mt-1">
                {monthCount} / {settings.monthlyAiLimit}
              </p>
            </div>
            <div className="bg-surface border border-line rounded-xl p-5">
              <p className="text-xs text-ink-muted">Chamadas gratuitas / locais</p>
              <p className="font-mono tabular-nums text-2xl font-semibold text-[#15803D] dark:text-[#6EE7B7] mt-1">
                {usageLogs.filter((l) => l.tier !== 'premium').length}
              </p>
            </div>
            <div className="bg-surface border border-line rounded-xl p-5">
              <p className="text-xs text-ink-muted">Custo estimado acumulado</p>
              <p className="font-mono tabular-nums text-2xl font-semibold text-brand-ink mt-1">
                US$ {totalEstimatedUsd.toFixed(4)}
              </p>
            </div>
          </div>

          {/* Configurable Cost Controls */}
          <div className="bg-surface border border-line rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Wallet className="w-4 h-4 text-brand-kicker" />
              <h2 className="font-editorial text-2xl font-semibold text-ink">
                Limites e Proteção de Custos
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <label className="flex items-center justify-between p-3.5 rounded-xl border border-line cursor-pointer">
                <div>
                  <p className="font-medium text-ink">Priorizar apenas serviços gratuitos</p>
                  <p className="text-xs text-ink-muted">Mantém o Modo 100% Gratuito ativo como padrão.</p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.freeModeOnly}
                  onChange={(e) => void onUpdateSettings({ freeModeOnly: e.target.checked })}
                  className="accent-[#6D3B9E] w-4 h-4"
                />
              </label>

              <label className="flex items-center justify-between p-3.5 rounded-xl border border-line cursor-pointer">
                <div>
                  <p className="font-medium text-ink">Permitir serviços pagos mediante confirmação</p>
                  <p className="text-xs text-ink-muted">
                    Nunca executa cobranças sem autorização expressa por clique.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.allowPaidWithConfirm}
                  onChange={(e) => void onUpdateSettings({ allowPaidWithConfirm: e.target.checked })}
                  className="accent-[#6D3B9E] w-4 h-4"
                />
              </label>

              <div>
                <label htmlFor="daily-limit" className="block text-xs font-medium text-ink-secondary mb-1">
                  Limite Diário de Requisições
                </label>
                <input
                  id="daily-limit"
                  type="number"
                  min={1}
                  max={5000}
                  value={settings.dailyAiLimit}
                  onChange={(e) =>
                    void onUpdateSettings({ dailyAiLimit: Math.max(1, Number(e.target.value) || 100) })
                  }
                  className="w-full px-3.5 py-2 text-sm font-mono tabular-nums border border-line-strong rounded-lg"
                />
              </div>

              <div>
                <label htmlFor="monthly-limit" className="block text-xs font-medium text-ink-secondary mb-1">
                  Limite Mensal de Requisições
                </label>
                <input
                  id="monthly-limit"
                  type="number"
                  min={10}
                  max={100000}
                  value={settings.monthlyAiLimit}
                  onChange={(e) =>
                    void onUpdateSettings({
                      monthlyAiLimit: Math.max(10, Number(e.target.value) || 2000),
                    })
                  }
                  className="w-full px-3.5 py-2 text-sm font-mono tabular-nums border border-line-strong rounded-lg"
                />
              </div>
            </div>
          </div>

          {/* Priority Strategy Table (Section 4.3) */}
          <div className="bg-surface border border-line rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-line-subtle">
              <h2 className="font-editorial text-2xl font-semibold text-ink">
                Estratégia Oficial de Prioridade Gratuita
              </h2>
            </div>
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-alt border-b border-line text-xs text-ink-secondary">
                <tr>
                  <th className="py-2.5 px-6 font-medium">Atividade</th>
                  <th className="py-2.5 px-6 font-medium">Estratégia do Roteador</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-subtle text-xs">
                {FREE_STRATEGY_ROWS.map((row) => (
                  <tr key={row.task}>
                    <td className="py-2.5 px-6 font-medium text-ink">{row.task}</td>
                    <td className="py-2.5 px-6 text-ink-secondary">{row.strategy}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Usage History */}
          <div className="bg-surface border border-line rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-line-subtle">
              <h2 className="font-editorial text-2xl font-semibold text-ink">
                Histórico de Consumo
              </h2>
            </div>
            {usageLogs.length === 0 ? (
              <p className="p-6 text-sm text-ink-muted">
                Nenhuma requisição registrada ainda. Use o Chat de IA ou o Estúdio Criativo para acompanhar o consumo em tempo real.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-surface-alt border-b border-line text-ink-secondary">
                    <tr>
                      <th className="py-2.5 px-4 font-medium">Data</th>
                      <th className="py-2.5 px-4 font-medium">Tarefa</th>
                      <th className="py-2.5 px-4 font-medium">Provedor / Modelo</th>
                      <th className="py-2.5 px-4 font-medium">Categoria</th>
                      <th className="py-2.5 px-4 font-medium">Status</th>
                      <th className="py-2.5 px-4 font-medium text-right">Custo Est.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-subtle">
                    {usageLogs.slice(0, 30).map((log) => (
                      <tr key={log.id}>
                        <td className="py-2.5 px-4 font-mono tabular-nums text-ink-muted whitespace-nowrap">
                          {new Date(log.createdAt).toLocaleString('pt-BR')}
                        </td>
                        <td className="py-2.5 px-4 text-ink">{log.taskType}</td>
                        <td className="py-2.5 px-4 text-ink-secondary">
                          {log.provider} · {log.model}
                        </td>
                        <td className="py-2.5 px-4 text-ink-secondary">{log.tier}</td>
                        <td className="py-2.5 px-4 font-medium">{log.status}</td>
                        <td className="py-2.5 px-4 font-mono tabular-nums text-right">
                          US$ {(log.estimatedCostUsd || 0).toFixed(4)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
