import React, { useMemo, useState } from 'react';
import {
  Copy,
  Edit3,
  Eye,
  EyeOff,
  Palette,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import type { Category, Product } from '../types';
import {
  BOUTIQUE_OCCASIONS,
  categoryMatches,
  filterProducts,
  formatBRL,
  isOnPromotion,
  slugify,
} from '../lib/catalogUtils';
import { apiFetch } from '../lib/apiClient';
import { SafeImage } from './SafeImage';

interface ProductsViewProps {
  mode: 'produtos' | 'categorias';
  products: Product[];
  categories: Category[];
  onSaveProduct: (product: Omit<Product, 'id'>, editId?: string) => Promise<void>;
  onDeleteProduct: (productId: string) => Promise<void>;
  onToggleProductActive: (product: Product) => Promise<void>;
  onDuplicateProduct: (product: Product) => Promise<void>;
  onSaveCategory: (cat: Omit<Category, 'id'>, editId?: string) => Promise<void>;
  onDeleteCategory: (catId: string) => Promise<void>;
  onOpenInStudio: (product: Product) => void;
}

const EMPTY_PRODUCT_FORM = {
  name: '',
  category: 'Agendas e planners',
  description: '',
  price: '',
  promoPrice: '',
  productionTime: '5 dias úteis',
  additionalInfo: '',
  variationsText: '',
  occasion: 'Uso Diário & Organização',
  available: true,
  active: true,
  featured: false,
  isLaunch: false,
  isMostWanted: false,
  isGiftSuggestion: false,
  imageUrl: '/src/assets/images/product_agenda_lilas_1797617256412.jpg',
};

const STUDIO_SAMPLE_IMAGES = [
  { label: 'Agenda Linho Lavanda', url: '/src/assets/images/product_agenda_lilas_1797617256412.jpg' },
  { label: 'Caderneta do Bebê Linho & Champagne', url: '/src/assets/images/product_caderneta_bebe_1797621152377.jpg' },
  { label: 'Kit Papelaria & Caixa Champagne', url: '/src/assets/images/product_papelaria_presente_1797621152720.jpg' },
  { label: 'Caneca Porcelana Botânica', url: '/src/assets/images/product_caneca_personalizada_1797617256756.jpg' },
  { label: 'Duo Caderno & Caderneta', url: '/src/assets/images/product_caderno_floral_1797617257341.jpg' },
  { label: 'Caixa Cartonagem Luxo', url: '/src/assets/images/product_kit_cartonagem_1797617260432.jpg' },
  { label: 'Kit Mimo Sublimação', url: '/src/assets/images/product_sublimacao_mimo_1797617258504.jpg' },
];

export const ProductsView: React.FC<ProductsViewProps> = ({
  mode,
  products,
  categories,
  onSaveProduct,
  onDeleteProduct,
  onToggleProductActive,
  onDuplicateProduct,
  onSaveCategory,
  onDeleteCategory,
  onOpenInStudio,
}) => {
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('Todas');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [form, setForm] = useState(EMPTY_PRODUCT_FORM);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');

  // Category form state
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catOrder, setCatOrder] = useState('10');
  const [editingCatId, setEditingCatId] = useState<string | undefined>(undefined);
  const [confirmDeleteCatId, setConfirmDeleteCatId] = useState<string | null>(null);

  const filteredProducts = useMemo(
    () => filterProducts(products, { search, category: catFilter }),
    [products, search, catFilter]
  );

  const handleOpenNewProduct = () => {
    setEditingId(undefined);
    setForm({
      ...EMPTY_PRODUCT_FORM,
      category: categories[0]?.name || 'Agendas',
    });
    setShowForm(true);
    setFeedback('');
  };

  const handleEditProduct = (p: Product) => {
    setEditingId(p.id);
    setForm({
      name: p.name,
      category: p.category,
      description: p.description,
      price: String(p.price),
      promoPrice: p.promoPrice !== null ? String(p.promoPrice) : '',
      productionTime: p.productionTime,
      additionalInfo: p.additionalInfo || '',
      variationsText: (p.variations || []).join(', '),
      occasion: p.occasion || 'Uso Diário & Organização',
      available: p.available,
      active: p.active,
      featured: p.featured,
      isLaunch: Boolean(p.isLaunch),
      isMostWanted: Boolean(p.isMostWanted),
      isGiftSuggestion: Boolean(p.isGiftSuggestion),
      imageUrl: p.images?.[0] || STUDIO_SAMPLE_IMAGES[0].url,
    });
    setShowForm(true);
    setFeedback('');
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setFeedback('');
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
        body: JSON.stringify({ dataUrl, prefix: 'produto' }),
      });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setFeedback(data.error || 'Falha ao enviar fotografia.');
        return;
      }
      setForm((prev) => ({ ...prev, imageUrl: data.url! }));
      setFeedback('Fotografia salva permanentemente no servidor.');
    } catch {
      setFeedback('Erro ao fazer upload da imagem.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmitProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericPrice = Number(form.price.replace(',', '.'));
    const numericPromo = form.promoPrice.trim() ? Number(form.promoPrice.replace(',', '.')) : null;
    if (!form.name.trim() || !Number.isFinite(numericPrice) || numericPrice < 0) {
      setFeedback('Informe um nome válido e preço maior ou igual a zero.');
      return;
    }
    setSaving(true);
    try {
      const variations = form.variationsText
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean)
        .slice(0, 12);

      await onSaveProduct(
        {
          name: form.name.trim(),
          slug: slugify(form.name),
          category: form.category,
          description: form.description.trim(),
          price: numericPrice,
          promoPrice:
            numericPromo !== null && Number.isFinite(numericPromo) && numericPromo > 0
              ? numericPromo
              : null,
          images: [form.imageUrl.trim() || STUDIO_SAMPLE_IMAGES[0].url],
          variations,
          occasion: form.occasion === 'Todas as ocasiões' ? '' : form.occasion,
          available: form.available,
          active: form.active,
          featured: form.featured,
          isLaunch: form.isLaunch,
          isMostWanted: form.isMostWanted,
          isGiftSuggestion: form.isGiftSuggestion,
          productionTime: form.productionTime.trim() || '5 dias úteis',
          additionalInfo: form.additionalInfo.trim(),
        },
        editingId
      );
      setShowForm(false);
      setEditingId(undefined);
      setFeedback('Produto sincronizado com o Catálogo Digital Público.');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    await onSaveCategory(
      {
        name: catName.trim(),
        slug: slugify(catName),
        description: catDesc.trim(),
        order: Number(catOrder) || categories.length + 1,
        active: true,
      },
      editingCatId
    );
    setCatName('');
    setCatDesc('');
    setCatOrder(String(categories.length + 2));
    setEditingCatId(undefined);
  };

  if (mode === 'categorias') {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-editorial text-3xl font-semibold text-ink">Categorias</h1>
            <p className="text-sm text-ink-secondary">
              Organize a vitrine do Catálogo Digital LA’BELLE por linha de produtos.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSubmitCategory}
          className="bg-surface border border-line rounded-2xl p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-end"
        >
          <div className="md:col-span-3">
            <label htmlFor="cat-name" className="block text-xs font-medium text-ink-secondary mb-1">
              Nome da Categoria
            </label>
            <input
              id="cat-name"
              type="text"
              required
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="Ex.: Papelaria Corporativa"
              className="w-full px-3 py-2 text-sm border border-line-strong rounded-lg focus:outline-none focus:border-brand"
            />
          </div>
          <div className="md:col-span-5">
            <label htmlFor="cat-desc" className="block text-xs font-medium text-ink-secondary mb-1">
              Descrição breve
            </label>
            <input
              id="cat-desc"
              type="text"
              value={catDesc}
              onChange={(e) => setCatDesc(e.target.value)}
              placeholder="Descrição exibida na organização do catálogo"
              className="w-full px-3 py-2 text-sm border border-line-strong rounded-lg focus:outline-none focus:border-brand"
            />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="cat-order" className="block text-xs font-medium text-ink-secondary mb-1">
              Ordem
            </label>
            <input
              id="cat-order"
              type="number"
              min={1}
              value={catOrder}
              onChange={(e) => setCatOrder(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-line-strong rounded-lg focus:outline-none focus:border-brand"
            />
          </div>
          <div className="md:col-span-2 flex gap-2">
            <button
              type="submit"
              className="w-full px-4 py-2 rounded-lg bg-brand text-white text-sm font-semibold hover:bg-brand-hover whitespace-nowrap"
            >
              {editingCatId ? 'Atualizar' : 'Adicionar'}
            </button>
          </div>
        </form>

        <div className="bg-surface border border-line rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-alt border-b border-line text-xs text-ink-secondary">
                <tr>
                  <th className="py-3 px-4 font-medium">Ordem</th>
                  <th className="py-3 px-4 font-medium">Categoria</th>
                  <th className="py-3 px-4 font-medium">Produtos</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-subtle">
                {[...categories]
                  .sort((a, b) => a.order - b.order)
                  .map((cat) => {
                    const count = products.filter((p) => categoryMatches(p.category, cat.name)).length;
                    return (
                      <tr key={cat.id} className="hover:bg-surface-alt">
                        <td className="py-3 px-4 font-mono tabular-nums text-xs text-ink-secondary">
                          {String(cat.order).padStart(2, '0')}
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-medium text-ink">{cat.name}</p>
                          {cat.description && (
                            <p className="text-xs text-ink-muted">{cat.description}</p>
                          )}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-xs text-ink-secondary">
                          {count}
                        </td>
                        <td className="py-3 px-4 text-xs text-ink-secondary">
                          {cat.active ? 'Ativa' : 'Inativa'}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCatId(cat.id);
                              setCatName(cat.name);
                              setCatDesc(cat.description);
                              setCatOrder(String(cat.order));
                            }}
                            aria-label={`Editar categoria ${cat.name}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-brand-ink hover:bg-surface-soft rounded-md mr-1"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            Editar
                          </button>
                          {confirmDeleteCatId === cat.id ? (
                            <button
                              type="button"
                              onClick={() => {
                                void onDeleteCategory(cat.id);
                                setConfirmDeleteCatId(null);
                              }}
                              className="px-2.5 py-1.5 text-xs font-semibold text-white bg-[#DC2626] rounded-md"
                            >
                              Confirmar exclusão
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteCatId(cat.id)}
                              aria-label={`Excluir categoria ${cat.name}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-[#B91C1C] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#3A161D] dark:bg-[#3A161D] rounded-md"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Excluir
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-semibold text-ink">
            Produtos do Catálogo
          </h1>
          <p className="text-sm text-ink-secondary">
            {products.length} cadastrados · Alterações atualizam automaticamente o Catálogo Digital e futuras artes.
          </p>
        </div>
        <button
          type="button"
          onClick={handleOpenNewProduct}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand text-white text-sm font-semibold hover:bg-brand-hover transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Novo Produto
        </button>
      </div>

      {feedback && (
        <div className="text-xs text-brand-ink bg-surface-soft border border-line-strong rounded-xl px-4 py-3">
          {feedback}
        </div>
      )}

      {/* Create / Edit Product Form */}
      {showForm && (
        <form
          onSubmit={handleSubmitProduct}
          className="bg-surface border border-line-strong rounded-2xl p-6 space-y-5"
        >
          <div className="flex items-center justify-between border-b border-line-subtle pb-3">
            <h2 className="font-editorial text-2xl font-semibold text-ink">
              {editingId ? 'Editar Produto' : 'Cadastrar Novo Produto'}
            </h2>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-xs text-ink-secondary hover:text-ink"
            >
              Cancelar
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2">
              <label htmlFor="prod-name" className="block text-xs font-medium text-ink-secondary mb-1">
                Nome do Produto *
              </label>
              <input
                id="prod-name"
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Ex.: Agenda Escolar Personalizada Lilás"
                className="w-full px-3.5 py-2 text-sm border border-line-strong rounded-lg focus:outline-none focus:border-brand"
              />
            </div>

            <div>
              <label htmlFor="prod-cat" className="block text-xs font-medium text-ink-secondary mb-1">
                Categoria *
              </label>
              <select
                id="prod-cat"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-line-strong rounded-lg bg-surface focus:outline-none focus:border-brand"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="prod-price" className="block text-xs font-medium text-ink-secondary mb-1">
                Preço Atual (R$) *
              </label>
              <input
                id="prod-price"
                type="number"
                step="0.01"
                min="0"
                required
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
                placeholder="98.90"
                className="w-full px-3.5 py-2 text-sm font-mono tabular-nums border border-line-strong rounded-lg focus:outline-none focus:border-brand"
              />
            </div>

            <div>
              <label htmlFor="prod-promo" className="block text-xs font-medium text-ink-secondary mb-1">
                Preço Promocional (R$, opcional)
              </label>
              <input
                id="prod-promo"
                type="number"
                step="0.01"
                min="0"
                value={form.promoPrice}
                onChange={(e) => setForm({ ...form, promoPrice: e.target.value })}
                placeholder="Deixe vazio se não houver oferta"
                className="w-full px-3.5 py-2 text-sm font-mono tabular-nums border border-line-strong rounded-lg focus:outline-none focus:border-brand"
              />
            </div>

            <div>
              <label htmlFor="prod-time" className="block text-xs font-medium text-ink-secondary mb-1">
                Prazo de Produção
              </label>
              <input
                id="prod-time"
                type="text"
                value={form.productionTime}
                onChange={(e) => setForm({ ...form, productionTime: e.target.value })}
                placeholder="5 dias úteis"
                className="w-full px-3.5 py-2 text-sm border border-line-strong rounded-lg focus:outline-none focus:border-brand"
              />
            </div>

            <div className="md:col-span-2 lg:col-span-3">
              <label htmlFor="prod-desc" className="block text-xs font-medium text-ink-secondary mb-1">
                Descrição Comercial
              </label>
              <textarea
                id="prod-desc"
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Descreva acabamento, materiais e possibilidades de personalização..."
                className="w-full px-3.5 py-2 text-sm border border-line-strong rounded-lg focus:outline-none focus:border-brand"
              />
            </div>

            <div className="md:col-span-2 lg:col-span-2">
              <label htmlFor="prod-variations" className="block text-xs font-medium text-ink-secondary mb-1">
                Variações Disponíveis (separadas por vírgula — opcional)
              </label>
              <input
                id="prod-variations"
                type="text"
                value={form.variationsText}
                onChange={(e) => setForm({ ...form, variationsText: e.target.value })}
                placeholder="Ex.: Miolo Datado, Miolo Permanente, Com Caixa Presente"
                className="w-full px-3.5 py-2 text-sm border border-line-strong rounded-lg focus:outline-none focus:border-brand"
              />
            </div>

            <div>
              <label htmlFor="prod-occasion" className="block text-xs font-medium text-ink-secondary mb-1">
                Ocasião / Coleção
              </label>
              <select
                id="prod-occasion"
                value={form.occasion}
                onChange={(e) => setForm({ ...form, occasion: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-line-strong rounded-lg bg-surface focus:outline-none focus:border-brand"
              >
                {BOUTIQUE_OCCASIONS.filter((o) => o !== 'Todas as ocasiões').map((occ) => (
                  <option key={occ} value={occ}>
                    {occ}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2 lg:col-span-3">
              <label htmlFor="prod-extra" className="block text-xs font-medium text-ink-secondary mb-1">
                Informações Adicionais (tamanhos, miolo, embalagem)
              </label>
              <input
                id="prod-extra"
                type="text"
                value={form.additionalInfo}
                onChange={(e) => setForm({ ...form, additionalInfo: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-line-strong rounded-lg focus:outline-none focus:border-brand"
              />
            </div>

            {/* Photo Upload & Gallery Picker */}
            <div className="md:col-span-2 lg:col-span-3 space-y-2">
              <span className="block text-xs font-medium text-ink-secondary">
                Fotografia do Produto (Armazenamento Permanente)
              </span>
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-line-strong bg-surface-alt text-xs font-semibold text-brand-ink hover:bg-surface-soft cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  {uploading ? 'Enviando foto...' : 'Enviar Foto do Dispositivo'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>

                <select
                  aria-label="Selecionar fotografia do acervo LA’BELLE"
                  value={
                    STUDIO_SAMPLE_IMAGES.some((i) => i.url === form.imageUrl)
                      ? form.imageUrl
                      : ''
                  }
                  onChange={(e) => {
                    if (e.target.value) setForm({ ...form, imageUrl: e.target.value });
                  }}
                  className="px-3 py-2 text-xs border border-line-strong rounded-lg bg-surface"
                >
                  <option value="">Ou escolher do acervo fotográfico...</option>
                  {STUDIO_SAMPLE_IMAGES.map((img) => (
                    <option key={img.url} value={img.url}>
                      {img.label}
                    </option>
                  ))}
                </select>
              </div>
              {form.imageUrl && (
                <div className="w-32 h-24 rounded-xl overflow-hidden border border-line">
                  <SafeImage src={form.imageUrl} alt="Prévia do produto" />
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5 pt-2 border-t border-line-subtle text-xs text-ink-secondary">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.active}
                onChange={(e) => setForm({ ...form, active: e.target.checked })}
                className="accent-[#6D3B9E]"
              />
              Ativo no Catálogo Público
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.available}
                onChange={(e) => setForm({ ...form, available: e.target.checked })}
                className="accent-[#6D3B9E]"
              />
              Disponível para encomenda
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.featured}
                onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                className="accent-[#6D3B9E]"
              />
              Destaque
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isLaunch}
                onChange={(e) => setForm({ ...form, isLaunch: e.target.checked })}
                className="accent-[#9874B8]"
              />
              Lançamento
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isMostWanted}
                onChange={(e) => setForm({ ...form, isMostWanted: e.target.checked })}
                className="accent-[#9874B8]"
              />
              Mais Procurado
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isGiftSuggestion}
                onChange={(e) => setForm({ ...form, isGiftSuggestion: e.target.checked })}
                className="accent-[#9874B8]"
              />
              Sugestão de Presente
            </label>
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 text-sm font-medium text-ink-secondary border border-line-strong rounded-lg hover:bg-surface-alt"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-semibold bg-brand text-white rounded-lg hover:bg-brand-hover disabled:opacity-60"
            >
              {saving ? 'Salvando...' : editingId ? 'Salvar Alterações' : 'Cadastrar Produto'}
            </button>
          </div>
        </form>
      )}

      {/* Search & Category Filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Pesquisar por nome, categoria ou descrição..."
            aria-label="Pesquisar produtos"
            className="w-full pl-10 pr-4 py-2 text-sm bg-surface border border-line-strong rounded-lg focus:outline-none focus:border-brand"
          />
        </div>
        <select
          aria-label="Filtrar produtos por categoria"
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="px-3.5 py-2 text-sm bg-surface border border-line-strong rounded-lg focus:outline-none focus:border-brand"
        >
          <option value="Todas">Todas as categorias</option>
          {categories.map((c) => (
            <option key={c.id} value={c.name}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {/* Product Table */}
      <div className="bg-surface border border-line rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface-alt border-b border-line text-xs text-ink-secondary">
              <tr>
                <th className="py-3 px-4 font-medium">Produto</th>
                <th className="py-3 px-4 font-medium">Categoria</th>
                <th className="py-3 px-4 font-medium">Preço</th>
                <th className="py-3 px-4 font-medium">Prazo</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle">
              {filteredProducts.map((p) => {
                const promo = isOnPromotion(p);
                return (
                  <tr key={p.id} className="hover:bg-surface-alt">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-10 rounded-lg overflow-hidden border border-line shrink-0">
                          <SafeImage src={p.images?.[0]} alt={p.name} />
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-ink truncate max-w-[260px]">
                            {p.name}
                          </p>
                          <p className="text-xs text-ink-muted">
                            {p.featured ? 'Destaque' : 'Padrão'}
                            {p.isLaunch ? ' · Lançamento' : ''}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-ink-secondary">{p.category}</td>
                    <td className="py-3 px-4 font-mono tabular-nums text-xs">
                      {promo ? (
                        <div>
                          <span className="font-semibold text-brand-ink">
                            {formatBRL(p.promoPrice!)}
                          </span>
                          <span className="block text-[11px] text-ink-muted line-through">
                            {formatBRL(p.price)}
                          </span>
                        </div>
                      ) : (
                        <span className="font-medium text-ink">{formatBRL(p.price)}</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-ink-secondary whitespace-nowrap">
                      {p.productionTime}
                    </td>
                    <td className="py-3 px-4 text-xs whitespace-nowrap">
                      <span className={p.active ? 'text-[#15803D] dark:text-[#6EE7B7] font-medium' : 'text-ink-muted'}>
                        {p.active ? 'Ativo' : 'Oculto'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onOpenInStudio(p)}
                          title="Criar arte no Estúdio Criativo"
                          aria-label={`Criar arte para ${p.name}`}
                          className="p-1.5 text-brand-kicker hover:bg-surface-soft rounded-md"
                        >
                          <Palette className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEditProduct(p)}
                          title="Editar"
                          aria-label={`Editar ${p.name}`}
                          className="p-1.5 text-ink-secondary hover:bg-surface-soft rounded-md"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDuplicateProduct(p)}
                          title="Duplicar"
                          aria-label={`Duplicar ${p.name}`}
                          className="p-1.5 text-ink-secondary hover:bg-surface-soft rounded-md"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onToggleProductActive(p)}
                          title={p.active ? 'Desativar' : 'Ativar'}
                          aria-label={`${p.active ? 'Desativar' : 'Ativar'} ${p.name}`}
                          className="p-1.5 text-ink-secondary hover:bg-surface-soft rounded-md"
                        >
                          {p.active ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                        </button>
                        {confirmDeleteId === p.id ? (
                          <button
                            type="button"
                            onClick={() => {
                              void onDeleteProduct(p.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2 py-1 text-xs font-semibold bg-[#DC2626] text-white rounded-md"
                          >
                            Confirmar
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(p.id)}
                            title="Excluir"
                            aria-label={`Excluir ${p.name}`}
                            className="p-1.5 text-[#B91C1C] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#3A161D] dark:bg-[#3A161D] rounded-md"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
