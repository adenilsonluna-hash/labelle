import React from 'react';
import {
  ArrowUpRight,
  FolderOpen,
  Megaphone,
  MessageCircle,
  Palette,
  Plus,
  Sparkles,
  Store,
} from 'lucide-react';
import type {
  ActivityLog,
  AdminSection,
  AiProviderStatus,
  AiUsageLog,
  ArtAsset,
  Campaign,
  Customer,
  Order,
  Product,
  StoreSettings,
  WhatsAppConversation,
} from '../types';
import { formatBRL, isOnPromotion, summarizeOrdersRevenue } from '../lib/catalogUtils';

interface DashboardViewProps {
  settings: StoreSettings;
  products: Product[];
  arts: ArtAsset[];
  campaigns: Campaign[];
  conversations: WhatsAppConversation[];
  customers: Customer[];
  orders: Order[];
  aiProviders: AiProviderStatus[];
  aiUsageLogs: AiUsageLog[];
  activityLogs: ActivityLog[];
  onNavigate: (section: AdminSection) => void;
  onOpenPublicCatalog: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  settings,
  products,
  arts,
  campaigns,
  conversations,
  customers,
  orders,
  aiProviders,
  aiUsageLogs,
  activityLogs,
  onNavigate,
  onOpenPublicCatalog,
}) => {
  const activeProducts = products.filter((p) => p.active).length;
  const promoProducts = products.filter((p) => p.active && isOnPromotion(p)).length;
  const unreadMessages = conversations.reduce((acc, c) => acc + (c.unreadCount || 0), 0);
  const connectedAiCount = aiProviders.filter((p) => p.connected).length;
  const freeAiCalls = aiUsageLogs.filter((l) => l.tier === 'gratuito' || l.tier === 'local').length;
  const orderSummary = summarizeOrdersRevenue(orders);

  const kpis = [
    { label: 'Produtos cadastrados', value: String(products.length), sub: `${activeProducts} ativos · ${promoProducts} em promoção` },
    { label: 'Artes produzidas', value: String(arts.length), sub: `${campaigns.length} campanhas criadas` },
    { label: 'Atendimento WhatsApp', value: String(conversations.length), sub: `${unreadMessages} mensagens pendentes` },
    { label: 'Clientes & Pedidos', value: String(orders.length), sub: `${customers.length} clientes · ${formatBRL(orderSummary.totalActiveValue)}` },
    { label: 'IAs conectadas', value: String(connectedAiCount), sub: `${aiUsageLogs.length} req (${freeAiCalls} gratuitas)` },
  ];

  const shortcuts: {
    label: string;
    description: string;
    icon: React.ReactNode;
    onClick: () => void;
  }[] = [
    {
      label: 'Cadastrar produto',
      description: 'Adicionar item ao catálogo e vitrine',
      icon: <Plus className="w-4 h-4 text-brand-kicker" />,
      onClick: () => onNavigate('produtos'),
    },
    {
      label: 'Criar arte com IA',
      description: 'Abrir Estúdio Criativo e Campanha 1 Clique',
      icon: <Palette className="w-4 h-4 text-brand-kicker" />,
      onClick: () => onNavigate('estudio'),
    },
    {
      label: 'Abrir catálogo',
      description: 'Visualizar vitrine pública dos clientes',
      icon: <Store className="w-4 h-4 text-brand-kicker" />,
      onClick: onOpenPublicCatalog,
    },
    {
      label: 'Abrir WhatsApp',
      description: 'Caixa de entrada com respostas sugeridas',
      icon: <MessageCircle className="w-4 h-4 text-brand-kicker" />,
      onClick: () => onNavigate('whatsapp'),
    },
    {
      label: 'Criar campanha',
      description: 'Datas comemorativas e divulgações',
      icon: <Megaphone className="w-4 h-4 text-brand-kicker" />,
      onClick: () => onNavigate('campanhas'),
    },
    {
      label: 'Abrir biblioteca de artes',
      description: 'Baixar, editar e gerenciar versões salvas',
      icon: <FolderOpen className="w-4 h-4 text-brand-kicker" />,
      onClick: () => onNavigate('biblioteca'),
    },
  ];

  return (
    <div className="space-y-8">
      {/* Focal Primary Action Banner */}
      <section className="bg-surface border border-line rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-medium text-brand-kicker">
            {settings.freeModeOnly
              ? 'Modo 100% Gratuito ativo · Proteção contra cobranças automáticas'
              : 'Modo Híbrido ativo · Serviços pagos exigem confirmação'}
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-ink">
            Central LA’BELLE Arte & Personalizados
          </h1>
          <p className="text-sm text-ink-secondary leading-relaxed">
            Gerencie seu catálogo público, crie artes e campanhas completas com prioridade em inteligência artificial gratuita, atenda no WhatsApp e acompanhe suas encomendas em um único lugar.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('estudio')}
            className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-brand text-white text-sm font-semibold hover:bg-brand-hover transition-colors whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-4 h-4" />
            CRIAR COM INTELIGÊNCIA ARTIFICIAL
          </button>
          <button
            type="button"
            onClick={() => onNavigate('central-ia')}
            className="inline-flex items-center gap-2 px-4 py-3.5 rounded-xl border border-line-strong bg-surface text-sm font-medium text-ink-secondary hover:bg-surface-alt transition-colors whitespace-nowrap shrink-0"
          >
            Chat & Provedores
            <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* Tabular KPI Strip */}
      <section aria-label="Indicadores principais">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
          {kpis.map((kpi) => (
            <div
              key={kpi.label}
              className="bg-surface border border-line rounded-xl p-5 flex flex-col justify-between gap-2"
            >
              <span className="text-xs font-medium text-ink-secondary">{kpi.label}</span>
              <span className="font-mono tabular-nums text-2xl font-semibold text-ink">
                {kpi.value}
              </span>
              <span className="text-xs text-ink-muted">{kpi.sub}</span>
            </div>
          ))}
        </div>
      </section>

      {/* 6 Official Quick Shortcuts */}
      <section className="space-y-3">
        <h2 className="font-editorial text-2xl font-semibold text-ink">Atalhos Rápidos</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {shortcuts.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={item.onClick}
              className="text-left bg-surface border border-line rounded-xl p-4 hover:border-brand hover:bg-surface-alt transition-colors flex items-start gap-3.5"
            >
              <div className="w-9 h-9 rounded-lg bg-surface-soft flex items-center justify-center shrink-0 mt-0.5">
                {item.icon}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink">{item.label}</p>
                <p className="text-xs text-ink-muted mt-0.5">{item.description}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Two-Column Recent Activity & Orders */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-surface border border-line rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-editorial text-2xl font-semibold text-ink">
              Pedidos Recentes
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('clientes-pedidos')}
              className="text-xs font-medium text-brand-ink hover:underline"
            >
              Ver todos
            </button>
          </div>
          {orders.length === 0 ? (
            <p className="text-sm text-ink-muted py-4">
              Nenhum pedido registrado ainda. Cadastre o primeiro pedido na aba Clientes e Pedidos.
            </p>
          ) : (
            <div className="divide-y divide-line-subtle">
              {orders.slice(0, 5).map((ord) => (
                <div key={ord.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink truncate">{ord.customerName}</p>
                    <p className="text-xs text-ink-muted truncate">
                      {ord.itemsSummary} · {ord.status}
                    </p>
                  </div>
                  <span className="font-mono tabular-nums text-sm font-semibold text-brand-ink shrink-0">
                    {formatBRL(ord.totalValue)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-surface border border-line rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-editorial text-2xl font-semibold text-ink">
              Histórico de Atividades
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('configuracoes')}
              className="text-xs font-medium text-brand-ink hover:underline"
            >
              Auditoria completa
            </button>
          </div>
          {activityLogs.length === 0 ? (
            <p className="text-sm text-ink-muted py-4">
              As ações administrativas realizadas no catálogo, estúdio e atendimento serão registradas aqui.
            </p>
          ) : (
            <div className="divide-y divide-line-subtle">
              {activityLogs.slice(0, 5).map((log) => (
                <div key={log.id} className="py-3 flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink">{log.action}</p>
                    <p className="text-xs text-ink-muted truncate">
                      {log.module} · {log.details}
                    </p>
                  </div>
                  <span className="font-mono tabular-nums text-[11px] text-ink-muted shrink-0">
                    {new Date(log.createdAt).toLocaleTimeString('pt-BR', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
