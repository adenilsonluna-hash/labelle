import React, { useMemo, useState } from 'react';
import { Plus, Search, Trash2 } from 'lucide-react';
import type { Customer, Order, OrderStatus, Product } from '../types';
import { ORDER_STATUSES, formatBRL, getEffectivePrice, summarizeOrdersRevenue } from '../lib/catalogUtils';

interface CustomersOrdersViewProps {
  customers: Customer[];
  orders: Order[];
  products: Product[];
  onSaveCustomer: (customer: Omit<Customer, 'id'>, editId?: string) => Promise<void>;
  onDeleteCustomer: (id: string) => Promise<void>;
  onSaveOrder: (order: Omit<Order, 'id'>, editId?: string) => Promise<void>;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  onDeleteOrder: (id: string) => Promise<void>;
}

export const CustomersOrdersView: React.FC<CustomersOrdersViewProps> = ({
  customers,
  orders,
  products,
  onSaveCustomer,
  onDeleteCustomer,
  onSaveOrder,
  onUpdateOrderStatus,
  onDeleteOrder,
}) => {
  const [tab, setTab] = useState<'pedidos' | 'clientes'>('pedidos');
  const [statusFilter, setStatusFilter] = useState<string>('Todos');
  const [search, setSearch] = useState('');

  // Order form
  const [showOrderForm, setShowOrderForm] = useState(false);
  const [ordCustomerName, setOrdCustomerName] = useState('');
  const [ordCustomerPhone, setOrdCustomerPhone] = useState('');
  const [ordProductId, setOrdProductId] = useState(products[0]?.id || '');
  const [ordSummary, setOrdSummary] = useState('');
  const [ordValue, setOrdValue] = useState('');
  const [ordStatus, setOrdStatus] = useState<OrderStatus>('Novo');
  const [ordNotes, setOrdNotes] = useState('');

  // Customer form
  const [showCustForm, setShowCustForm] = useState(false);
  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [custEmail, setCustEmail] = useState('');
  const [custInterests, setCustInterests] = useState('');
  const [custNotes, setCustNotes] = useState('');
  const [custLgpd, setCustLgpd] = useState(true);

  const summary = useMemo(() => summarizeOrdersRevenue(orders), [orders]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'Todos' && o.status !== statusFilter) return false;
      if (!q) return true;
      return `${o.customerName} ${o.itemsSummary} ${o.notes}`.toLowerCase().includes(q);
    });
  }, [orders, statusFilter, search]);

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter((c) =>
      `${c.name} ${c.phone} ${c.interests} ${c.notes}`.toLowerCase().includes(q)
    );
  }, [customers, search]);

  const handleSelectProductForOrder = (pid: string) => {
    setOrdProductId(pid);
    const p = products.find((item) => item.id === pid);
    if (p) {
      setOrdSummary(p.name);
      setOrdValue(String(getEffectivePrice(p)));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-semibold text-ink">
            Clientes e Pedidos
          </h1>
          <p className="text-sm text-ink-secondary">
            Organize encomendas, prazos, valores e histórico de atendimento com proteção LGPD.
          </p>
        </div>

        <div className="inline-flex items-center p-1 bg-surface-track rounded-xl self-start">
          <button
            type="button"
            onClick={() => setTab('pedidos')}
            className={`px-4 py-2 text-xs font-medium rounded-lg ${
              tab === 'pedidos' ? 'bg-surface text-ink shadow-xs' : 'text-ink-secondary'
            }`}
          >
            Pedidos ({orders.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('clientes')}
            className={`px-4 py-2 text-xs font-medium rounded-lg ${
              tab === 'clientes' ? 'bg-surface text-ink shadow-xs' : 'text-ink-secondary'
            }`}
          >
            Clientes ({customers.length})
          </button>
        </div>
      </div>

      {/* Revenue & Status KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-surface border border-line rounded-xl p-4">
          <p className="text-xs text-ink-muted">Total em pedidos ativos</p>
          <p className="font-mono tabular-nums text-xl font-semibold text-brand-ink mt-1">
            {formatBRL(summary.totalActiveValue)}
          </p>
        </div>
        <div className="bg-surface border border-line rounded-xl p-4">
          <p className="text-xs text-ink-muted">Em aberto / negociação</p>
          <p className="font-mono tabular-nums text-xl font-semibold text-ink mt-1">
            {summary.pendingCount}
          </p>
        </div>
        <div className="bg-surface border border-line rounded-xl p-4">
          <p className="text-xs text-ink-muted">Em produção / prontos</p>
          <p className="font-mono tabular-nums text-xl font-semibold text-ink mt-1">
            {summary.inProductionCount}
          </p>
        </div>
        <div className="bg-surface border border-line rounded-xl p-4">
          <p className="text-xs text-ink-muted">Entregues</p>
          <p className="font-mono tabular-nums text-xl font-semibold text-[#15803D] dark:text-[#6EE7B7] mt-1">
            {summary.deliveredCount}
          </p>
        </div>
      </div>

      {/* ORDERS TAB */}
      {tab === 'pedidos' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3 justify-between">
            <div className="flex flex-wrap gap-2 flex-1">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar por cliente ou produto..."
                  className="w-full pl-9 pr-3 py-2 text-xs bg-surface border border-line-strong rounded-lg"
                />
              </div>
              <select
                aria-label="Filtrar pedidos por status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 text-xs bg-surface border border-line-strong rounded-lg"
              >
                <option value="Todos">Todos os status</option>
                {ORDER_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setShowOrderForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand text-white text-xs font-semibold hover:bg-brand-hover whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Novo Pedido
            </button>
          </div>

          {showOrderForm && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const val = Number(ordValue.replace(',', '.'));
                if (!ordCustomerName.trim() || !ordSummary.trim() || !Number.isFinite(val)) return;
                await onSaveOrder({
                  customerName: ordCustomerName.trim(),
                  customerPhone: ordCustomerPhone.trim(),
                  productIds: ordProductId ? [ordProductId] : [],
                  itemsSummary: ordSummary.trim(),
                  totalValue: val,
                  status: ordStatus,
                  notes: ordNotes.trim(),
                });
                setOrdCustomerName('');
                setOrdCustomerPhone('');
                setOrdSummary('');
                setOrdValue('');
                setOrdNotes('');
                setShowOrderForm(false);
              }}
              className="bg-surface border border-line-strong rounded-2xl p-5 grid grid-cols-1 md:grid-cols-3 gap-4"
            >
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">Nome do Cliente *</label>
                <input
                  type="text"
                  required
                  value={ordCustomerName}
                  onChange={(e) => setOrdCustomerName(e.target.value)}
                  placeholder="Ex.: Juliana Martins"
                  className="w-full px-3 py-2 text-xs border border-line-strong rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">Telefone</label>
                <input
                  type="text"
                  value={ordCustomerPhone}
                  onChange={(e) => setOrdCustomerPhone(e.target.value)}
                  placeholder="(11) 99999-8888"
                  className="w-full px-3 py-2 text-xs font-mono border border-line-strong rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">Associar Produto</label>
                <select
                  value={ordProductId}
                  onChange={(e) => handleSelectProductForOrder(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-line-strong rounded-lg bg-surface"
                >
                  <option value="">Selecionar do catálogo...</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {formatBRL(getEffectivePrice(p))}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">Itens da Encomenda *</label>
                <input
                  type="text"
                  required
                  value={ordSummary}
                  onChange={(e) => setOrdSummary(e.target.value)}
                  placeholder="Ex.: 2x Agenda Linho Lavanda"
                  className="w-full px-3 py-2 text-xs border border-line-strong rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">Valor Total (R$) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={ordValue}
                  onChange={(e) => setOrdValue(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono border border-line-strong rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">Status Inicial</label>
                <select
                  value={ordStatus}
                  onChange={(e) => setOrdStatus(e.target.value as OrderStatus)}
                  className="w-full px-3 py-2 text-xs border border-line-strong rounded-lg bg-surface"
                >
                  {ORDER_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-ink-secondary mb-1">Observações da Personalização</label>
                <input
                  type="text"
                  value={ordNotes}
                  onChange={(e) => setOrdNotes(e.target.value)}
                  placeholder="Nome na capa, cor da fita, data combinada..."
                  className="w-full px-3 py-2 text-xs border border-line-strong rounded-lg"
                />
              </div>
              <div className="flex items-end justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowOrderForm(false)}
                  className="px-3 py-2 text-xs text-ink-secondary"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-brand text-white text-xs font-semibold"
                >
                  Registrar Pedido
                </button>
              </div>
            </form>
          )}

          <div className="bg-surface border border-line rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-surface-alt border-b border-line text-ink-secondary">
                  <tr>
                    <th className="py-3 px-4 font-medium">Cliente</th>
                    <th className="py-3 px-4 font-medium">Encomenda</th>
                    <th className="py-3 px-4 font-medium">Valor</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-subtle">
                  {filteredOrders.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-ink-muted">
                        Nenhum pedido encontrado.
                      </td>
                    </tr>
                  ) : (
                    filteredOrders.map((ord) => (
                      <tr key={ord.id} className="hover:bg-surface-alt">
                        <td className="py-3 px-4">
                          <p className="font-semibold text-ink">{ord.customerName}</p>
                          <p className="font-mono text-[11px] text-ink-muted">{ord.customerPhone}</p>
                        </td>
                        <td className="py-3 px-4">
                          <p className="text-ink">{ord.itemsSummary}</p>
                          {ord.notes && <p className="text-[11px] text-ink-muted">{ord.notes}</p>}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums font-semibold text-brand-ink">
                          {formatBRL(ord.totalValue)}
                        </td>
                        <td className="py-3 px-4">
                          <select
                            aria-label={`Status do pedido de ${ord.customerName}`}
                            value={ord.status}
                            onChange={(e) =>
                              void onUpdateOrderStatus(ord.id, e.target.value as OrderStatus)
                            }
                            className="px-2.5 py-1.5 text-xs border border-line-strong rounded-lg bg-surface text-ink"
                          >
                            {ORDER_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => void onDeleteOrder(ord.id)}
                            aria-label={`Excluir pedido de ${ord.customerName}`}
                            className="p-1.5 text-[#B91C1C] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#3A161D] dark:bg-[#3A161D] rounded-md"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* CUSTOMERS TAB */}
      {tab === 'clientes' && (
        <div className="space-y-4">
          <div className="flex justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar cliente..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-surface border border-line-strong rounded-lg"
              />
            </div>
            <button
              type="button"
              onClick={() => setShowCustForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand text-white text-xs font-semibold hover:bg-brand-hover"
            >
              <Plus className="w-3.5 h-3.5" />
              Novo Cliente
            </button>
          </div>

          {showCustForm && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!custName.trim() || !custPhone.trim()) return;
                await onSaveCustomer({
                  name: custName.trim(),
                  phone: custPhone.trim(),
                  email: custEmail.trim(),
                  interests: custInterests.trim(),
                  notes: custNotes.trim(),
                  consentLgpd: custLgpd,
                });
                setCustName('');
                setCustPhone('');
                setCustEmail('');
                setCustInterests('');
                setCustNotes('');
                setShowCustForm(false);
              }}
              className="bg-surface border border-line-strong rounded-2xl p-5 grid grid-cols-1 md:grid-cols-3 gap-4"
            >
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">Nome Completo *</label>
                <input
                  type="text"
                  required
                  value={custName}
                  onChange={(e) => setCustName(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-line-strong rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">Telefone / WhatsApp *</label>
                <input
                  type="text"
                  required
                  value={custPhone}
                  onChange={(e) => setCustPhone(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono border border-line-strong rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">E-mail (opcional)</label>
                <input
                  type="email"
                  value={custEmail}
                  onChange={(e) => setCustEmail(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-line-strong rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">Produtos de Interesse</label>
                <input
                  type="text"
                  value={custInterests}
                  onChange={(e) => setCustInterests(e.target.value)}
                  placeholder="Agendas, Canecas, Cartonagem..."
                  className="w-full px-3 py-2 text-xs border border-line-strong rounded-lg"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-ink-secondary mb-1">Observações</label>
                <input
                  type="text"
                  value={custNotes}
                  onChange={(e) => setCustNotes(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-line-strong rounded-lg"
                />
              </div>
              <div className="md:col-span-3 flex items-center justify-between pt-2">
                <label className="inline-flex items-center gap-2 text-xs text-ink-secondary">
                  <input
                    type="checkbox"
                    checked={custLgpd}
                    onChange={(e) => setCustLgpd(e.target.checked)}
                    className="accent-[#6D3B9E]"
                  />
                  Consentimento LGPD registrado para contato comercial
                </label>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-brand text-white text-xs font-semibold"
                >
                  Salvar Cliente
                </button>
              </div>
            </form>
          )}

          <div className="bg-surface border border-line rounded-2xl overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface-alt border-b border-line text-ink-secondary">
                <tr>
                  <th className="py-3 px-4 font-medium">Cliente</th>
                  <th className="py-3 px-4 font-medium">Contato</th>
                  <th className="py-3 px-4 font-medium">Interesses</th>
                  <th className="py-3 px-4 font-medium">LGPD</th>
                  <th className="py-3 px-4 font-medium text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-subtle">
                {filteredCustomers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-ink-muted">
                      Nenhum cliente cadastrado ainda.
                    </td>
                  </tr>
                ) : (
                  filteredCustomers.map((c) => (
                    <tr key={c.id} className="hover:bg-surface-alt">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-ink">{c.name}</p>
                        {c.notes && <p className="text-[11px] text-ink-muted">{c.notes}</p>}
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-ink-secondary">
                        {c.phone}
                        {c.email && <span className="block font-sans text-ink-muted">{c.email}</span>}
                      </td>
                      <td className="py-3 px-4 text-ink-secondary">{c.interests || '—'}</td>
                      <td className="py-3 px-4 text-[#15803D] dark:text-[#6EE7B7]">
                        {c.consentLgpd ? 'Autorizado' : 'Pendente'}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => void onDeleteCustomer(c.id)}
                          aria-label={`Excluir cliente ${c.name}`}
                          className="p-1.5 text-[#B91C1C] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#3A161D] dark:bg-[#3A161D] rounded-md"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
