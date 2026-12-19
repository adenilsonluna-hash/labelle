import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  CheckCheck,
  MessageCircle,
  Paperclip,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type {
  AiProviderStatus,
  AiUsageLog,
  Product,
  QuickReply,
  StoreSettings,
  WhatsAppConversation,
} from '../types';
import { formatBRL, getEffectivePrice } from '../lib/catalogUtils';
import { apiFetch } from '../lib/apiClient';

interface WhatsAppViewProps {
  settings: StoreSettings;
  products: Product[];
  providers: AiProviderStatus[];
  conversations: WhatsAppConversation[];
  quickReplies: QuickReply[];
  whatsappConnected: boolean;
  onCreateConversation: (contactName: string, contactPhone: string, initialText: string) => Promise<void>;
  onSendMessage: (
    convId: string,
    text: string,
    options?: { aiAssisted?: boolean; mediaUrl?: string; mediaType?: string; deliveryStatus?: string }
  ) => Promise<void>;
  onMarkRead: (convId: string) => Promise<void>;
  onToggleArchive: (conv: WhatsAppConversation) => Promise<void>;
  onAddQuickReply: (category: string, title: string, body: string) => Promise<void>;
  onRecordAiUsage: (entry: Omit<AiUsageLog, 'id' | 'createdAt'>) => Promise<void>;
}

const QUICK_REPLY_CATEGORIES = [
  'Boas-vindas',
  'Apresentação',
  'Catálogo',
  'Preços',
  'Prazos',
  'Formas de pagamento',
  'Encomendas',
  'Agradecimento',
  'Pós-venda',
];

export const WhatsAppView: React.FC<WhatsAppViewProps> = ({
  settings,
  products,
  providers,
  conversations,
  quickReplies,
  whatsappConnected,
  onCreateConversation,
  onSendMessage,
  onMarkRead,
  onToggleArchive,
  onAddQuickReply,
  onRecordAiUsage,
}) => {
  const [selectedConvId, setSelectedConvId] = useState<string>(conversations[0]?.id || '');
  const [search, setSearch] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [draftText, setDraftText] = useState('');
  const [aiSuggestion, setAiSuggestion] = useState('');
  const [aiModel, setAiModel] = useState('auto');
  const [loadingAi, setLoadingAi] = useState(false);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState('');
  const [showConnectPanel, setShowConnectPanel] = useState(false);
  const [testingWa, setTestingWa] = useState(false);
  const [waTestResult, setWaTestResult] = useState('');

  // New conversation form
  const [showNewConv, setShowNewConv] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newMsg, setNewMsg] = useState('');

  // New quick reply form
  const [showNewQr, setShowNewQr] = useState(false);
  const [qrCat, setQrCat] = useState(QUICK_REPLY_CATEGORIES[0]);
  const [qrTitle, setQrTitle] = useState('');
  const [qrBody, setQrBody] = useState('');

  useEffect(() => {
    if (!selectedConvId && conversations.length > 0) {
      setSelectedConvId(conversations[0].id);
    }
  }, [conversations, selectedConvId]);

  const filteredConversations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return conversations.filter((c) => {
      if (Boolean(c.archived) !== showArchived) return false;
      if (!q) return true;
      return `${c.contactName} ${c.contactPhone} ${c.lastMessage}`.toLowerCase().includes(q);
    });
  }, [conversations, search, showArchived]);

  const activeConv = useMemo(
    () => conversations.find((c) => c.id === selectedConvId) ?? null,
    [conversations, selectedConvId]
  );

  const catalogSummary = useMemo(
    () =>
      products
        .filter((p) => p.active)
        .map(
          (p) =>
            `${p.name} (${p.category}): ${formatBRL(getEffectivePrice(p))} | Prazo: ${p.productionTime}`
        )
        .join('\n'),
    [products]
  );

  const textModels = useMemo(
    () =>
      providers
        .filter((p) => p.connected && p.enabled)
        .flatMap((p) => p.models)
        .filter((m) => m.capabilities.includes('text')),
    [providers]
  );

  const handleTestWhatsApp = async () => {
    setTestingWa(true);
    setWaTestResult('');
    try {
      const res = await apiFetch('/api/integrations/test/whatsapp', { method: 'POST' });
      const data = (await res.json()) as { message?: string };
      setWaTestResult(data.message || 'Teste concluído.');
    } catch {
      setWaTestResult('Erro de rede ao testar Meta Cloud API.');
    } finally {
      setTestingWa(false);
    }
  };

  const handleGenerateAiSuggestion = async () => {
    if (!activeConv) return;
    setLoadingAi(true);
    setAiSuggestion('');
    setNotice('');
    try {
      const historyText = (activeConv.messages || [])
        .slice(-8)
        .map((m) => `${m.direction === 'inbound' ? activeConv.contactName : 'LA’BELLE'}: ${m.text}`)
        .join('\n');

      const res = await apiFetch('/api/ai/whatsapp-suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contactName: activeConv.contactName,
          conversationText: historyText,
          catalogSummary,
          storeInfo: `Pagamento: ${settings.paymentMethods} | Prazo padrão: ${settings.defaultProductionTime} | Horário: ${settings.businessHours}`,
          preferredModelId: aiModel,
          policy: {
            freeModeOnly: settings.freeModeOnly,
            allowPaidWithConfirm: settings.allowPaidWithConfirm,
            dailyUsageCount: 0,
            dailyLimit: settings.dailyAiLimit,
            monthlyUsageCount: 0,
            monthlyLimit: settings.monthlyAiLimit,
          },
        }),
      });
      const data = (await res.json()) as {
        suggestion?: string;
        providerUsed?: string;
        modelUsed?: string;
        tier?: 'gratuito' | 'premium' | 'local';
        estimatedCostUsd?: number;
        error?: string;
      };
      if (!res.ok || !data.suggestion) {
        setNotice(data.error || 'Não foi possível gerar sugestão de resposta.');
        return;
      }
      setAiSuggestion(data.suggestion);
      await onRecordAiUsage({
        provider: data.providerUsed || 'google',
        model: data.modelUsed || 'gemini-4-hydrogen',
        tier: data.tier || 'gratuito',
        taskType: 'Sugestão WhatsApp com IA',
        estimatedCostUsd: data.estimatedCostUsd || 0,
        status: 'sucesso',
        summary: `Atendimento para ${activeConv.contactName}`,
      });
    } catch {
      setNotice('Erro ao consultar o AI Gateway.');
    } finally {
      setLoadingAi(false);
    }
  };

  const handleSend = async (textToSend: string, aiAssisted = false) => {
    if (!activeConv || !textToSend.trim() || sending) return;
    setSending(true);
    setNotice('');
    try {
      const res = await apiFetch('/api/whatsapp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          toPhone: activeConv.contactPhone,
          text: textToSend.trim(),
        }),
      });
      const data = (await res.json()) as {
        deliveryStatus?: string;
        notice?: string;
        error?: string;
      };
      await onSendMessage(activeConv.id, textToSend.trim(), {
        aiAssisted,
        deliveryStatus: data.deliveryStatus || 'registrado_localmente',
      });
      setDraftText('');
      setAiSuggestion('');
      if (data.notice) setNotice(data.notice);
      if (data.error) setNotice(data.error);
    } finally {
      setSending(false);
    }
  };

  const handleAttachFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeConv) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result);
      const res = await apiFetch('/api/storage/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dataUrl, prefix: 'whatsapp' }),
      });
      const data = (await res.json()) as { url?: string; mimeType?: string };
      if (res.ok && data.url) {
        await onSendMessage(activeConv.id, `Arquivo enviado: ${file.name}`, {
          mediaUrl: data.url,
          mediaType: data.mimeType,
          deliveryStatus: whatsappConnected ? 'enviado_meta_api' : 'registrado_localmente',
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const webhookUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/api/whatsapp/webhook`
      : '/api/whatsapp/webhook';

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-semibold text-ink">
            WhatsApp — Atendimento Integrado
          </h1>
          <p className="text-sm text-ink-secondary">
            Integração oficial Meta WhatsApp Business Cloud API · Revisão humana obrigatória em respostas com IA.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowNewConv((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-line-strong bg-surface text-xs font-semibold text-brand-ink hover:bg-surface-alt whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Nova Conversa
          </button>
          <button
            type="button"
            onClick={() => setShowConnectPanel((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand text-white text-xs font-semibold hover:bg-brand-hover whitespace-nowrap"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            CONECTAR WHATSAPP BUSINESS
          </button>
        </div>
      </div>

      {/* Official Meta Cloud API Connection Drawer */}
      {showConnectPanel && (
        <div className="bg-surface border border-line-strong rounded-2xl p-5 space-y-3 text-xs text-ink-secondary">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-brand-kicker" />
              <strong className="text-sm text-ink">
                Conexão Oficial — WhatsApp Business Platform (Cloud API)
              </strong>
            </div>
            <span className={whatsappConnected ? 'text-[#15803D] dark:text-[#6EE7B7] font-semibold' : 'text-ink-muted'}>
              {whatsappConnected ? 'API Oficial Conectada' : 'Aguardando Credenciais da Meta'}
            </span>
          </div>
          <p className="leading-relaxed">
            A plataforma utiliza exclusivamente a <strong>Cloud API oficial da Meta</strong> (sem clonagem de sessão e respeitando a janela de atendimento de 24h e consentimento do cliente). Conversas pessoais anteriores não disponibilizadas pela API não são importadas automaticamente.
          </p>
          <div className="bg-surface-alt border border-line rounded-xl p-3 space-y-1 font-mono text-[11px]">
            <p>URL do Webhook Oficial: {webhookUrl}</p>
            <p>
              Variáveis seguras no servidor (Settings &gt; Secrets): WHATSAPP_ACCESS_TOKEN,
              WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_VERIFY_TOKEN, META_APP_SECRET
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={testingWa}
              onClick={() => void handleTestWhatsApp()}
              className="px-3.5 py-2 rounded-lg bg-brand text-white font-semibold hover:bg-brand-hover"
            >
              {testingWa ? 'Validando...' : 'Testar Conexão Oficial'}
            </button>
            {waTestResult && <span className="text-brand-ink">{waTestResult}</span>}
          </div>
        </div>
      )}

      {showNewConv && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!newName.trim() || !newPhone.trim()) return;
            await onCreateConversation(
              newName.trim(),
              newPhone.trim(),
              newMsg.trim() || 'Olá! Gostaria de informações sobre personalizados LA’BELLE.'
            );
            setNewName('');
            setNewPhone('');
            setNewMsg('');
            setShowNewConv(false);
          }}
          className="bg-surface border border-line rounded-2xl p-4 grid grid-cols-1 md:grid-cols-4 gap-3 items-end"
        >
          <div>
            <label className="block text-xs text-ink-secondary mb-1">Nome do Cliente</label>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Ex.: Mariana Souza"
              className="w-full px-3 py-2 text-xs border border-line-strong rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs text-ink-secondary mb-1">WhatsApp (com DDD)</label>
            <input
              type="text"
              required
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              placeholder="5511999998888"
              className="w-full px-3 py-2 text-xs font-mono border border-line-strong rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs text-ink-secondary mb-1">Mensagem Inicial</label>
            <input
              type="text"
              value={newMsg}
              onChange={(e) => setNewMsg(e.target.value)}
              placeholder="Interesse em agenda personalizada..."
              className="w-full px-3 py-2 text-xs border border-line-strong rounded-lg"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-brand text-white text-xs font-semibold hover:bg-brand-hover"
          >
            Registrar Atendimento
          </button>
        </form>
      )}

      {notice && (
        <div className="text-xs text-brand-ink bg-surface-soft border border-line-strong rounded-xl px-4 py-3">
          {notice}
        </div>
      )}

      {/* 3-Column WhatsApp Inbox */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 min-h-[560px]">
        {/* Column 1: Conversations List */}
        <aside className="lg:col-span-3 bg-surface border border-line rounded-2xl p-3 flex flex-col gap-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar conversas..."
              aria-label="Pesquisar conversas no WhatsApp"
              className="w-full pl-8 pr-3 py-2 text-xs border border-line-strong rounded-lg"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-surface-soft rounded-lg text-xs">
            <button
              type="button"
              onClick={() => setShowArchived(false)}
              className={`flex-1 py-1.5 rounded-md font-medium ${
                !showArchived ? 'bg-surface text-ink' : 'text-ink-secondary'
              }`}
            >
              Ativas
            </button>
            <button
              type="button"
              onClick={() => setShowArchived(true)}
              className={`flex-1 py-1.5 rounded-md font-medium ${
                showArchived ? 'bg-surface text-ink' : 'text-ink-secondary'
              }`}
            >
              Arquivadas
            </button>
          </div>

          <div className="space-y-1 overflow-y-auto flex-1">
            {filteredConversations.length === 0 ? (
              <p className="text-xs text-ink-muted p-3 text-center">
                Nenhuma conversa nesta lista.
              </p>
            ) : (
              filteredConversations.map((conv) => (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => {
                    setSelectedConvId(conv.id);
                    if (conv.unreadCount > 0) void onMarkRead(conv.id);
                  }}
                  className={`w-full text-left p-3 rounded-xl transition-colors ${
                    selectedConvId === conv.id
                      ? 'bg-surface-soft text-ink'
                      : 'hover:bg-surface-alt text-ink-secondary'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold truncate">{conv.contactName}</span>
                    {conv.unreadCount > 0 && (
                      <span className="font-mono text-[11px] font-bold text-brand-kicker">
                        {conv.unreadCount} nova(s)
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-ink-muted truncate mt-0.5">{conv.lastMessage}</p>
                </button>
              ))
            )}
          </div>
        </aside>

        {/* Column 2: Active Message Area */}
        <div className="lg:col-span-6 bg-surface border border-line rounded-2xl flex flex-col">
          {!activeConv ? (
            <div className="flex-1 flex items-center justify-center p-8 text-center text-sm text-ink-muted">
              Selecione ou registre uma conversa para iniciar o atendimento integrado.
            </div>
          ) : (
            <>
              <div className="p-4 border-b border-line-subtle flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-ink">{activeConv.contactName}</h2>
                  <p className="font-mono text-[11px] text-ink-muted">
                    {activeConv.contactPhone} · {activeConv.windowOpen ? 'Janela 24h ativa' : 'Usar template aprovado'}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void onMarkRead(activeConv.id)}
                    title="Marcar como lida"
                    aria-label="Marcar conversa como lida"
                    className="p-2 rounded-lg text-ink-secondary hover:bg-surface-alt"
                  >
                    <CheckCheck className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void onToggleArchive(activeConv)}
                    title={activeConv.archived ? 'Desarquivar' : 'Arquivar'}
                    aria-label="Arquivar conversa"
                    className="p-2 rounded-lg text-ink-secondary hover:bg-surface-alt"
                  >
                    <Archive className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[360px] bg-surface-alt">
                {(activeConv.messages || []).map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      msg.direction === 'outbound' ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                        msg.direction === 'outbound'
                          ? 'bg-brand text-white'
                          : 'bg-surface border border-line text-ink'
                      }`}
                    >
                      {msg.mediaUrl && msg.mediaType?.startsWith('image/') && (
                        <img
                          src={msg.mediaUrl}
                          alt="Mídia anexada"
                          className="max-h-40 rounded-lg mb-2"
                        />
                      )}
                      {msg.text}
                    </div>
                    <span className="text-[10px] text-ink-muted mt-1 px-1">
                      {new Date(msg.createdAt).toLocaleTimeString('pt-BR', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                      {msg.aiAssisted ? ' · revisado com IA' : ''}
                    </span>
                  </div>
                ))}
              </div>

              {/* AI Reply Review Box (Mandatory Admin Approval Before Sending) */}
              {aiSuggestion && (
                <div className="mx-4 mt-3 p-3.5 rounded-xl bg-surface-alt border border-line-strong space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-brand-ink">
                      Sugestão da IA — Revise e aprove antes de enviar
                    </span>
                    <button
                      type="button"
                      onClick={() => setAiSuggestion('')}
                      className="text-ink-muted hover:text-ink"
                    >
                      Descartar
                    </button>
                  </div>
                  <textarea
                    rows={3}
                    value={aiSuggestion}
                    onChange={(e) => setAiSuggestion(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-surface border border-line-strong rounded-lg"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setDraftText(aiSuggestion);
                        setAiSuggestion('');
                      }}
                      className="px-3 py-1.5 text-xs text-brand-ink border border-line-strong rounded-lg bg-surface"
                    >
                      Editar no campo
                    </button>
                    <button
                      type="button"
                      disabled={sending}
                      onClick={() => void handleSend(aiSuggestion, true)}
                      className="px-3.5 py-1.5 text-xs font-semibold bg-brand text-white rounded-lg hover:bg-brand-hover"
                    >
                      Aprovar e Enviar
                    </button>
                  </div>
                </div>
              )}

              {/* Composer + RESPONDER COM IA */}
              <div className="p-4 border-t border-line-subtle space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <select
                      aria-label="Modelo para responder com IA"
                      value={aiModel}
                      onChange={(e) => setAiModel(e.target.value)}
                      className="px-2.5 py-1.5 text-xs border border-line-strong rounded-lg bg-surface-alt"
                    >
                      <option value="auto">IA Automática (Gratuita)</option>
                      {textModels.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={loadingAi}
                      onClick={() => void handleGenerateAiSuggestion()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-soft text-brand-ink text-xs font-semibold hover:bg-surface-soft whitespace-nowrap"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      {loadingAi ? 'Gerando sugestão...' : 'RESPONDER COM IA'}
                    </button>
                  </div>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleSend(draftText, false);
                  }}
                  className="flex items-center gap-2"
                >
                  <label
                    title="Enviar imagem ou documento"
                    className="p-2.5 rounded-xl border border-line-strong text-ink-secondary hover:bg-surface-alt cursor-pointer"
                  >
                    <Paperclip className="w-4 h-4" />
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,application/pdf"
                      onChange={handleAttachFile}
                      className="hidden"
                    />
                  </label>
                  <input
                    type="text"
                    value={draftText}
                    onChange={(e) => setDraftText(e.target.value)}
                    placeholder="Escreva sua resposta para o cliente..."
                    aria-label="Mensagem de resposta WhatsApp"
                    className="flex-1 px-3.5 py-2 text-xs border border-line-strong rounded-xl focus:outline-none focus:border-brand"
                  />
                  <button
                    type="submit"
                    disabled={sending || !draftText.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand text-white text-xs font-semibold hover:bg-brand-hover disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Enviar
                  </button>
                </form>
              </div>
            </>
          )}
        </div>

        {/* Column 3: Quick Replies Library */}
        <aside className="lg:col-span-3 bg-surface border border-line rounded-2xl p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="font-editorial text-xl font-semibold text-ink">
              Respostas Rápidas
            </h2>
            <button
              type="button"
              onClick={() => setShowNewQr((v) => !v)}
              className="text-xs font-semibold text-brand-kicker hover:underline"
            >
              + Novo
            </button>
          </div>

          {showNewQr && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!qrTitle.trim() || !qrBody.trim()) return;
                await onAddQuickReply(qrCat, qrTitle.trim(), qrBody.trim());
                setQrTitle('');
                setQrBody('');
                setShowNewQr(false);
              }}
              className="p-3 rounded-xl bg-surface-alt border border-line-strong space-y-2 text-xs"
            >
              <select
                value={qrCat}
                onChange={(e) => setQrCat(e.target.value)}
                className="w-full px-2 py-1.5 border border-line-strong rounded bg-surface"
              >
                {QUICK_REPLY_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                value={qrTitle}
                onChange={(e) => setQrTitle(e.target.value)}
                placeholder="Título do modelo"
                className="w-full px-2 py-1.5 border border-line-strong rounded bg-surface"
              />
              <textarea
                rows={2}
                required
                value={qrBody}
                onChange={(e) => setQrBody(e.target.value)}
                placeholder="Texto da resposta rápida..."
                className="w-full px-2 py-1.5 border border-line-strong rounded bg-surface"
              />
              <button
                type="submit"
                className="w-full py-1.5 rounded bg-brand text-white font-semibold"
              >
                Salvar Modelo
              </button>
            </form>
          )}

          <div className="space-y-2 overflow-y-auto max-h-[460px]">
            {quickReplies.map((qr) => (
              <button
                key={qr.id}
                type="button"
                onClick={() => setDraftText(qr.body)}
                className="w-full text-left p-3 rounded-xl border border-line-subtle hover:border-brand/60 hover:bg-surface-alt transition-colors space-y-1"
              >
                <p className="text-[11px] text-brand-kicker font-medium">{qr.category}</p>
                <p className="text-xs font-semibold text-ink">{qr.title}</p>
                <p className="text-[11px] text-ink-secondary line-clamp-2">{qr.body}</p>
              </button>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
};
