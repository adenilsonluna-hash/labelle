import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Bot,
  FolderOpen,
  Globe,
  Home,
  Layers,
  LogOut,
  Megaphone,
  Menu,
  MessageCircle,
  Package,
  Palette,
  Plug,
  Search,
  Settings,
  Share2,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import type {
  ActivityLog,
  AdminSection,
  AiChatSession,
  AiProviderId,
  AiProviderStatus,
  AiUsageLog,
  ArtAsset,
  Campaign,
  Category,
  Customer,
  MioloTemplateRecord,
  MockupScenario,
  Order,
  OrderStatus,
  Product,
  QuickReply,
  StoreSettings,
  StudioProjectRecord,
  WhatsAppConversation,
} from './types';
import { INITIAL_MOCKUP_SCENARIOS } from './lib/mockupCatalog';
import { DEFAULT_MIOLO_TEMPLATES } from './lib/plannerEngine';
import {
  DEFAULT_STORE_SETTINGS,
  INITIAL_CATEGORIES,
  INITIAL_PRODUCTS,
  INITIAL_QUICK_REPLIES,
} from './lib/catalogUtils';
import {
  auth,
  createFirestoreDoc,
  createSubcollectionDoc,
  deleteFirestoreDoc,
  fetchAdminCollection,
  fetchPublicCatalogFromFirestore,
  fetchSubcollectionDocs,
  isVerifiedAdminUser,
  signInWithGoogleAdmin,
  signOutAdmin,
  updateFirestoreDoc,
  upsertSettingsDoc,
} from './lib/firebase';
import { apiFetch, setAdminBearerToken } from './lib/apiClient';
import {
  applyThemeToDocument,
  getNextTheme,
  readStoredTheme,
  type ThemeMode,
} from './lib/theme';
import { applyBrandIdentityToDocument } from './lib/brandTheme';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LaBelleLogo } from './components/LaBelleLogo';
import { ThemeToggleButton } from './components/ThemeToggleButton';
import { CommandPalette } from './components/CommandPalette';
import { PublicCatalog } from './components/PublicCatalog';
import { AdminAuthGate } from './components/AdminAuthGate';
import { DashboardView } from './components/DashboardView';
import { BrandIdentityView } from './components/BrandIdentityView';
import { ProductsView } from './components/ProductsView';
import { AiCentralView } from './components/AiCentralView';
import { StudioHubView } from './components/studio/StudioHubView';
import { WhatsAppView } from './components/WhatsAppView';
import { CustomersOrdersView } from './components/CustomersOrdersView';
import { MarketingSuiteView } from './components/MarketingSuiteView';
import { IntegrationsSettingsView } from './components/IntegrationsSettingsView';

const MENU_ITEMS: { id: AdminSection; label: string; icon: React.ReactNode }[] = [
  { id: 'inicio', label: 'Início', icon: <Home className="w-4 h-4" /> },
  { id: 'identidade', label: 'Identidade da Marca', icon: <Sparkles className="w-4 h-4" /> },
  { id: 'produtos', label: 'Produtos', icon: <Package className="w-4 h-4" /> },
  { id: 'categorias', label: 'Categorias', icon: <Layers className="w-4 h-4" /> },
  { id: 'catalogo', label: 'Catálogo Digital', icon: <Globe className="w-4 h-4" /> },
  { id: 'central-ia', label: 'Central de IAs', icon: <Bot className="w-4 h-4" /> },
  { id: 'estudio', label: 'Estúdio Criativo', icon: <Palette className="w-4 h-4" /> },
  { id: 'whatsapp', label: 'WhatsApp', icon: <MessageCircle className="w-4 h-4" /> },
  { id: 'clientes-pedidos', label: 'Clientes e Pedidos', icon: <Users className="w-4 h-4" /> },
  { id: 'campanhas', label: 'Campanhas', icon: <Megaphone className="w-4 h-4" /> },
  { id: 'biblioteca', label: 'Biblioteca de Artes', icon: <FolderOpen className="w-4 h-4" /> },
  { id: 'redes-sociais', label: 'Redes Sociais', icon: <Share2 className="w-4 h-4" /> },
  { id: 'integracoes', label: 'Integrações', icon: <Plug className="w-4 h-4" /> },
  { id: 'configuracoes', label: 'Configurações', icon: <Settings className="w-4 h-4" /> },
];

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function LaBellePlatform() {
  const [viewMode, setViewMode] = useState<'public' | 'admin'>(() => {
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get('autostart') === '1' || sp.get('autostart') === 'admin') {
        return 'admin';
      }
    }
    return 'public';
  });

  const [selectedProductSlug, setSelectedProductSlug] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      return new URLSearchParams(window.location.search).get('produto');
    }
    return null;
  });

  const [section, setSection] = useState<AdminSection>('inicio');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [theme, setTheme] = useState<ThemeMode>(() => readStoredTheme());

  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => getNextTheme(prev));
  }, []);

  // Auth State (Firebase Google Auth OR Server-verified local scrypt Bearer token in memory)
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [localAdminToken, setLocalAdminToken] = useState<string | null>(null);
  const [localAdminProfile, setLocalAdminProfile] = useState<{ email: string; name: string } | null>(null);

  const isFirebaseAdmin = isVerifiedAdminUser(firebaseUser);
  const isAuthenticatedAdmin = isFirebaseAdmin || Boolean(localAdminToken);

  // Core Domain State (hydrated from Firestore, starting with deterministic LA'BELLE studio catalog)
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [categories, setCategories] = useState<Category[]>(
    INITIAL_CATEGORIES.map((c) => ({ ...c, createdAt: new Date().toISOString() }))
  );
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [arts, setArts] = useState<ArtAsset[]>([]);
  const [conversations, setConversations] = useState<WhatsAppConversation[]>([]);
  const [quickReplies, setQuickReplies] = useState<QuickReply[]>(
    INITIAL_QUICK_REPLIES.map((q) => ({ ...q, createdAt: new Date().toISOString() }))
  );
  const [aiUsageLogs, setAiUsageLogs] = useState<AiUsageLog[]>([]);
  const [chatSessions, setChatSessions] = useState<AiChatSession[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [studioProjects, setStudioProjects] = useState<StudioProjectRecord[]>(() => {
    try {
      const raw = localStorage.getItem('labelle_studio_projects_v1');
      return raw ? (JSON.parse(raw) as StudioProjectRecord[]) : [];
    } catch {
      return [];
    }
  });
  const [mioloTemplates, setMioloTemplates] = useState<MioloTemplateRecord[]>(() => {
    try {
      const raw = localStorage.getItem('labelle_miolo_templates_v1');
      return raw ? (JSON.parse(raw) as MioloTemplateRecord[]) : DEFAULT_MIOLO_TEMPLATES;
    } catch {
      return DEFAULT_MIOLO_TEMPLATES;
    }
  });
  const [mockupScenarios, setMockupScenarios] = useState<MockupScenario[]>(() => {
    try {
      const raw = localStorage.getItem('labelle_mockup_scenarios_v1');
      return raw ? (JSON.parse(raw) as MockupScenario[]) : INITIAL_MOCKUP_SCENARIOS;
    } catch {
      return INITIAL_MOCKUP_SCENARIOS;
    }
  });

  // Studio deep-link state & live brand identity preview draft
  const [studioProductId, setStudioProductId] = useState<string | null>(null);
  const [studioEditArt, setStudioEditArt] = useState<ArtAsset | null>(null);
  const [brandPreview, setBrandPreview] = useState<Partial<StoreSettings> | null>(null);

  useEffect(() => {
    if (section !== 'identidade') {
      setBrandPreview(null);
    }
  }, [section]);

  useEffect(() => {
    applyBrandIdentityToDocument(
      {
        primaryColor: brandPreview?.primaryColor ?? settings.primaryColor,
        secondaryColor: brandPreview?.secondaryColor ?? settings.secondaryColor,
        champagneColor: brandPreview?.champagneColor ?? settings.champagneColor,
        logoScale: brandPreview?.logoScale ?? settings.logoScale,
      },
      theme
    );
  }, [
    settings.primaryColor,
    settings.secondaryColor,
    settings.champagneColor,
    settings.logoScale,
    brandPreview,
    theme,
  ]);

  // Server Integrations State
  const [aiProviders, setAiProviders] = useState<AiProviderStatus[]>([]);
  const [lastAiRefreshAt, setLastAiRefreshAt] = useState<string | null>(null);
  const [integrationsSummary, setIntegrationsSummary] = useState({
    whatsapp: { connected: false, authMethod: 'Meta WhatsApp Business Cloud API', webhookPath: '/api/whatsapp/webhook' },
    social: { instagramConnected: false, facebookConnected: false, authMethod: 'Meta Graph API' },
    storage: { firestoreConnected: true, localMediaCount: 0 },
  });

  // Sync URL query param when opening a product page
  const handleSelectPublicProduct = (slug: string | null) => {
    setSelectedProductSlug(slug);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (slug) {
        url.searchParams.set('produto', slug);
      } else {
        url.searchParams.delete('produto');
      }
      window.history.replaceState({}, '', url.toString());
    }
  };

  // Subscribe to Firebase Auth
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setFirebaseUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Global Ctrl+K / Cmd+K shortcut for Admin Command Palette
  useEffect(() => {
    if (viewMode !== 'admin' || !isAuthenticatedAdmin) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewMode, isAuthenticatedAdmin]);

  // Load server-side AI providers & integration statuses once authenticated
  const loadServerIntegrations = useCallback(async () => {
    try {
      const res = await apiFetch('/api/integrations/status');
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.aiProviders)) {
        setAiProviders(data.aiProviders);
        setLastAiRefreshAt(data.aiProviders[0]?.lastCheckedAt || new Date().toISOString());
      }
      if (data.whatsapp && data.social && data.storage) {
        setIntegrationsSummary({
          whatsapp: data.whatsapp,
          social: data.social,
          storage: data.storage,
        });
      }
    } catch {
      // keep defaults if offline
    }
  }, []);

  useEffect(() => {
    if (isAuthenticatedAdmin) {
      void loadServerIntegrations();
    }
  }, [isAuthenticatedAdmin, loadServerIntegrations]);

  // Load public catalog from Firestore on boot
  useEffect(() => {
    fetchPublicCatalogFromFirestore()
      .then((res) => {
        if (!res) return;
        if (res.settings) {
          setSettings((prev) => ({ ...prev, ...(res.settings as Partial<StoreSettings>) }));
        }
        if (res.categories.length > 0) {
          setCategories(res.categories as Category[]);
        }
        if (res.products.length > 0) {
          setProducts(res.products as Product[]);
        }
      })
      .catch(() => {
        // Fallback to initial studio catalog when Firestore has no seeded docs yet
      });
  }, []);

  // Load private admin collections from Firestore once verified admin signs in
  const loadAdminFirestoreData = useCallback(async () => {
    if (!isFirebaseAdmin) return;
    try {
      const [
        prods,
        cats,
        custs,
        ords,
        camps,
        artDocs,
        convs,
        qrs,
        usage,
        sessions,
        logs,
        studioProjDocs,
        mioloTplDocs,
        scenarioDocs,
      ] = await Promise.all([
        fetchAdminCollection<Product>('products', 100),
        fetchAdminCollection<Category>('categories', 50),
        fetchAdminCollection<Customer>('customers', 100),
        fetchAdminCollection<Order>('orders', 100),
        fetchAdminCollection<Campaign>('campaigns', 60),
        fetchAdminCollection<ArtAsset>('arts', 80),
        fetchAdminCollection<WhatsAppConversation>('whatsappConversations', 60),
        fetchAdminCollection<QuickReply>('quickReplies', 50),
        fetchAdminCollection<AiUsageLog>('aiUsageLogs', 100),
        fetchAdminCollection<AiChatSession>('aiChatSessions', 30),
        fetchAdminCollection<ActivityLog>('activityLogs', 50),
        fetchAdminCollection<StudioProjectRecord>('studioProjects', 80),
        fetchAdminCollection<MioloTemplateRecord>('mioloTemplates', 50),
        fetchAdminCollection<MockupScenario>('mockupScenarios', 40),
      ]);

      if (prods.length > 0) setProducts(prods);
      if (cats.length > 0) setCategories(cats);
      setCustomers(custs);
      setOrders(ords);
      setCampaigns(camps);
      setArts(artDocs);
      if (qrs.length > 0) setQuickReplies(qrs);
      setAiUsageLogs(usage);
      setActivityLogs(logs);
      if (studioProjDocs.length > 0) setStudioProjects(studioProjDocs);
      if (mioloTplDocs.length > 0) setMioloTemplates(mioloTplDocs);
      if (scenarioDocs.length > 0) setMockupScenarios(scenarioDocs);

      // Load messages for recent conversations
      const hydratedConvs = await Promise.all(
        convs.slice(0, 15).map(async (conv) => ({
          ...conv,
          messages: await fetchSubcollectionDocs<NonNullable<WhatsAppConversation['messages']>[number]>(
            'whatsappConversations',
            conv.id,
            'messages',
            50
          ),
        }))
      );
      setConversations(hydratedConvs);

      const hydratedSessions = await Promise.all(
        sessions.slice(0, 10).map(async (sess) => ({
          ...sess,
          messages: await fetchSubcollectionDocs<AiChatSession['messages'][number]>(
            'aiChatSessions',
            sess.id,
            'messages',
            50
          ),
        }))
      );
      setChatSessions(hydratedSessions);
    } catch {
      // Handled by structured logger
    }
  }, [isFirebaseAdmin]);

  useEffect(() => {
    if (authReady && isFirebaseAdmin) {
      void loadAdminFirestoreData();
    }
  }, [authReady, isFirebaseAdmin, loadAdminFirestoreData]);

  // --- Audit Activity Logger ---
  const logActivity = useCallback(
    async (action: string, module: string, details: string) => {
      const id = makeId('act');
      const actorEmail = firebaseUser?.email || localAdminProfile?.email || 'admin@labelle';
      const entry: ActivityLog = {
        id,
        action,
        module,
        details: details.slice(0, 500),
        actorEmail,
        createdAt: new Date().toISOString(),
      };
      setActivityLogs((prev) => [entry, ...prev].slice(0, 100));
      if (isFirebaseAdmin) {
        await createFirestoreDoc(
          'activityLogs',
          id,
          { action, module, details: entry.details, actorEmail },
          false
        );
      }
    },
    [firebaseUser, localAdminProfile, isFirebaseAdmin]
  );

  // --- Store Settings Mutation ---
  const handleUpdateSettings = async (partial: Partial<StoreSettings>) => {
    const next: StoreSettings = { ...settings, ...partial };
    setSettings(next);
    if (isFirebaseAdmin) {
      const { updatedAt: _omit, ...clean } = next;
      void _omit;
      await upsertSettingsDoc('public', clean);
    }
    await logActivity('Configurações atualizadas', 'Configurações', Object.keys(partial).join(', '));
  };

  // --- Product CRUD ---
  const handleSaveProduct = async (productData: Omit<Product, 'id'>, editId?: string) => {
    const id = editId || makeId('prod');
    const now = new Date().toISOString();
    if (editId) {
      setProducts((prev) =>
        prev.map((p) => (p.id === editId ? { ...p, ...productData, updatedAt: now } : p))
      );
      if (isFirebaseAdmin) {
        await updateFirestoreDoc('products', editId, productData as unknown as Record<string, unknown>);
      }
      await logActivity('Produto atualizado', 'Produtos', productData.name);
    } else {
      const created: Product = { id, ...productData, createdAt: now, updatedAt: now };
      setProducts((prev) => [created, ...prev]);
      if (isFirebaseAdmin) {
        await createFirestoreDoc('products', id, productData as unknown as Record<string, unknown>);
      }
      await logActivity('Produto cadastrado', 'Produtos', productData.name);
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    const target = products.find((p) => p.id === productId);
    setProducts((prev) => prev.filter((p) => p.id !== productId));
    if (isFirebaseAdmin) {
      await deleteFirestoreDoc('products', productId);
    }
    await logActivity('Produto excluído', 'Produtos', target?.name || productId);
  };

  const handleToggleProductActive = async (product: Product) => {
    const nextActive = !product.active;
    setProducts((prev) =>
      prev.map((p) => (p.id === product.id ? { ...p, active: nextActive } : p))
    );
    if (isFirebaseAdmin) {
      await updateFirestoreDoc('products', product.id, { active: nextActive });
    }
    await logActivity(
      nextActive ? 'Produto ativado' : 'Produto ocultado',
      'Produtos',
      product.name
    );
  };

  const handleDuplicateProduct = async (product: Product) => {
    const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = product;
    void _id;
    void _c;
    void _u;
    await handleSaveProduct({
      ...rest,
      name: `${product.name} (Cópia)`,
      slug: `${product.slug}-copia-${Date.now().toString().slice(-4)}`,
    });
  };

  // --- Category CRUD ---
  const handleSaveCategory = async (catData: Omit<Category, 'id'>, editId?: string) => {
    const id = editId || makeId('cat');
    const now = new Date().toISOString();
    if (editId) {
      setCategories((prev) =>
        prev.map((c) => (c.id === editId ? { ...c, ...catData, updatedAt: now } : c))
      );
      if (isFirebaseAdmin) {
        await updateFirestoreDoc('categories', editId, catData as unknown as Record<string, unknown>);
      }
      await logActivity('Categoria atualizada', 'Categorias', catData.name);
    } else {
      setCategories((prev) => [...prev, { id, ...catData, createdAt: now, updatedAt: now }]);
      if (isFirebaseAdmin) {
        await createFirestoreDoc('categories', id, catData as unknown as Record<string, unknown>);
      }
      await logActivity('Categoria criada', 'Categorias', catData.name);
    }
  };

  const handleDeleteCategory = async (catId: string) => {
    setCategories((prev) => prev.filter((c) => c.id !== catId));
    if (isFirebaseAdmin) {
      await deleteFirestoreDoc('categories', catId);
    }
    await logActivity('Categoria removida', 'Categorias', catId);
  };

  // --- AI Usage & Chat Persistence ---
  const handleRecordAiUsage = async (entry: Omit<AiUsageLog, 'id' | 'createdAt'>) => {
    const id = makeId('aiu');
    const created: AiUsageLog = { ...entry, id, createdAt: new Date().toISOString() };
    setAiUsageLogs((prev) => [created, ...prev].slice(0, 150));
    if (isFirebaseAdmin) {
      await createFirestoreDoc('aiUsageLogs', id, entry as unknown as Record<string, unknown>, false);
    }
  };

  const handleSaveChatSession = async (session: AiChatSession) => {
    setChatSessions((prev) => {
      const exists = prev.some((s) => s.id === session.id);
      return exists ? prev.map((s) => (s.id === session.id ? session : s)) : [session, ...prev];
    });
    if (isFirebaseAdmin) {
      await createFirestoreDoc('aiChatSessions', session.id, {
        title: session.title,
        providerMode: session.providerMode,
      });
      const lastTwo = session.messages.slice(-2);
      for (const msg of lastTwo) {
        await createSubcollectionDoc('aiChatSessions', session.id, 'messages', msg.id, {
          role: msg.role,
          text: msg.text,
          providerUsed: msg.providerUsed || '',
          modelUsed: msg.modelUsed || '',
        });
      }
    }
  };

  // --- Art Library ---
  const handleSaveArt = async (artData: Omit<ArtAsset, 'id' | 'createdAt' | 'updatedAt'>) => {
    const id = makeId('art');
    const now = new Date().toISOString();
    const created: ArtAsset = { id, ...artData, createdAt: now, updatedAt: now };
    setArts((prev) => [created, ...prev]);
    if (isFirebaseAdmin) {
      await createFirestoreDoc('arts', id, artData as unknown as Record<string, unknown>);
    }
    await logActivity('Arte salva na Biblioteca', 'Estúdio Criativo', artData.title);
  };

  const handleDuplicateArt = async (art: ArtAsset) => {
    const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = art;
    void _id;
    void _c;
    void _u;
    await handleSaveArt({
      ...rest,
      title: `${art.title} (v${art.version + 1})`,
      version: art.version + 1,
    });
  };

  const handleDeleteArt = async (artId: string) => {
    setArts((prev) => prev.filter((a) => a.id !== artId));
    if (isFirebaseAdmin) {
      await deleteFirestoreDoc('arts', artId);
    }
    await logActivity('Arte excluída', 'Biblioteca de Artes', artId);
  };

  // --- WhatsApp Inbox ---
  const handleCreateConversation = async (
    contactName: string,
    contactPhone: string,
    initialText: string
  ) => {
    const convId = makeId('wa');
    const msgId = makeId('msg');
    const now = new Date().toISOString();
    const newConv: WhatsAppConversation = {
      id: convId,
      contactName,
      contactPhone,
      lastMessage: initialText,
      unreadCount: 1,
      archived: false,
      windowOpen: true,
      createdAt: now,
      updatedAt: now,
      messages: [
        {
          id: msgId,
          direction: 'inbound',
          text: initialText,
          createdAt: now,
        },
      ],
    };
    setConversations((prev) => [newConv, ...prev]);
    if (isFirebaseAdmin) {
      await createFirestoreDoc('whatsappConversations', convId, {
        contactName,
        contactPhone,
        lastMessage: initialText,
        unreadCount: 1,
        archived: false,
        windowOpen: true,
      });
      await createSubcollectionDoc('whatsappConversations', convId, 'messages', msgId, {
        direction: 'inbound',
        text: initialText,
      });
    }
    await logActivity('Nova conversa registrada', 'WhatsApp', contactName);
  };

  const handleSendWhatsAppMessage = async (
    convId: string,
    text: string,
    options?: { aiAssisted?: boolean; mediaUrl?: string; mediaType?: string; deliveryStatus?: string }
  ) => {
    const msgId = makeId('msg');
    const now = new Date().toISOString();
    const newMsg = {
      id: msgId,
      direction: 'outbound' as const,
      text,
      mediaUrl: options?.mediaUrl,
      mediaType: options?.mediaType,
      aiAssisted: options?.aiAssisted,
      deliveryStatus: options?.deliveryStatus,
      createdAt: now,
    };
    setConversations((prev) =>
      prev.map((c) =>
        c.id === convId
          ? {
              ...c,
              lastMessage: text,
              unreadCount: 0,
              updatedAt: now,
              messages: [...(c.messages || []), newMsg],
            }
          : c
      )
    );
    if (isFirebaseAdmin) {
      await updateFirestoreDoc('whatsappConversations', convId, {
        lastMessage: text,
        unreadCount: 0,
      });
      await createSubcollectionDoc('whatsappConversations', convId, 'messages', msgId, {
        direction: 'outbound',
        text,
        mediaUrl: options?.mediaUrl || '',
        mediaType: options?.mediaType || '',
        aiAssisted: Boolean(options?.aiAssisted),
        deliveryStatus: options?.deliveryStatus || 'registrado_localmente',
      });
    }
  };

  const handleMarkWhatsAppRead = async (convId: string) => {
    setConversations((prev) => prev.map((c) => (c.id === convId ? { ...c, unreadCount: 0 } : c)));
    if (isFirebaseAdmin) {
      await updateFirestoreDoc('whatsappConversations', convId, { unreadCount: 0 });
    }
  };

  const handleToggleWhatsAppArchive = async (conv: WhatsAppConversation) => {
    const next = !conv.archived;
    setConversations((prev) =>
      prev.map((c) => (c.id === conv.id ? { ...c, archived: next } : c))
    );
    if (isFirebaseAdmin) {
      await updateFirestoreDoc('whatsappConversations', conv.id, { archived: next });
    }
  };

  const handleAddQuickReply = async (category: string, title: string, body: string) => {
    const id = makeId('qr');
    const now = new Date().toISOString();
    setQuickReplies((prev) => [{ id, category, title, body, createdAt: now, updatedAt: now }, ...prev]);
    if (isFirebaseAdmin) {
      await createFirestoreDoc('quickReplies', id, { category, title, body });
    }
  };

  // --- Customers & Orders ---
  const handleSaveCustomer = async (data: Omit<Customer, 'id'>) => {
    const id = makeId('cust');
    const now = new Date().toISOString();
    setCustomers((prev) => [{ id, ...data, createdAt: now, updatedAt: now }, ...prev]);
    if (isFirebaseAdmin) {
      await createFirestoreDoc('customers', id, data as unknown as Record<string, unknown>);
    }
    await logActivity('Cliente cadastrado', 'Clientes', data.name);
  };

  const handleDeleteCustomer = async (id: string) => {
    setCustomers((prev) => prev.filter((c) => c.id !== id));
    if (isFirebaseAdmin) await deleteFirestoreDoc('customers', id);
  };

  const handleSaveOrder = async (data: Omit<Order, 'id'>) => {
    const id = makeId('ord');
    const now = new Date().toISOString();
    setOrders((prev) => [{ id, ...data, createdAt: now, updatedAt: now }, ...prev]);
    if (isFirebaseAdmin) {
      await createFirestoreDoc('orders', id, data as unknown as Record<string, unknown>);
    }
    await logActivity('Pedido registrado', 'Pedidos', `${data.customerName} · ${data.itemsSummary}`);
  };

  const handleUpdateOrderStatus = async (orderId: string, status: OrderStatus) => {
    setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status } : o)));
    if (isFirebaseAdmin) {
      await updateFirestoreDoc('orders', orderId, { status });
    }
    await logActivity('Status de pedido alterado', 'Pedidos', `${orderId} -> ${status}`);
  };

  const handleDeleteOrder = async (id: string) => {
    setOrders((prev) => prev.filter((o) => o.id !== id));
    if (isFirebaseAdmin) await deleteFirestoreDoc('orders', id);
  };

  // --- Campaigns ---
  const handleSaveCampaign = async (data: Omit<Campaign, 'id'>) => {
    const id = makeId('camp');
    const now = new Date().toISOString();
    setCampaigns((prev) => [{ id, ...data, createdAt: now, updatedAt: now }, ...prev]);
    if (isFirebaseAdmin) {
      await createFirestoreDoc('campaigns', id, data as unknown as Record<string, unknown>);
    }
    await logActivity('Campanha criada', 'Campanhas', data.title);
  };

  const handleDeleteCampaign = async (id: string) => {
    setCampaigns((prev) => prev.filter((c) => c.id !== id));
    if (isFirebaseAdmin) await deleteFirestoreDoc('campaigns', id);
  };

  // --- Backup JSON Export ---
  const handleExportBackup = () => {
    const backup = {
      exportedAt: new Date().toISOString(),
      platform: 'Catálogo Digital LA’BELLE Arte & Personalizados',
      settings,
      categories,
      products,
      customers,
      orders,
      campaigns,
      arts,
      quickReplies,
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `labelle-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    void logActivity('Backup exportado', 'Segurança', 'Backup JSON completo gerado pelo administrador.');
  };

  // --- Render Public Digital Catalog ---
  if (viewMode === 'public') {
    return (
      <PublicCatalog
        settings={settings}
        categories={categories}
        products={products}
        selectedProductSlug={selectedProductSlug}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onSelectProduct={handleSelectPublicProduct}
        onOpenAdmin={() => setViewMode('admin')}
      />
    );
  }

  // --- Render Admin Auth Gate if not yet authenticated ---
  if (!isAuthenticatedAdmin) {
    return (
      <AdminAuthGate
        brandName={settings.brandName}
        logoUrl={settings.logoUrl}
        logoScale={settings.logoScale}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onGoogleSignIn={async () => {
          await signInWithGoogleAdmin();
        }}
        onLocalAuthSuccess={(token, admin) => {
          setAdminBearerToken(token);
          setLocalAdminToken(token);
          setLocalAdminProfile(admin);
        }}
        onBackToCatalog={() => setViewMode('public')}
      />
    );
  }

  // --- Render Authenticated Admin Workspace ---
  const currentMenuLabel = MENU_ITEMS.find((m) => m.id === section)?.label || 'Início';
  const adminDisplayEmail = firebaseUser?.email || localAdminProfile?.email || 'Administradora';
  const activeLogoUrl = brandPreview?.logoUrl ?? settings.logoUrl;
  const activeBrandName = brandPreview?.brandName ?? settings.brandName;
  const activeLogoScale = brandPreview?.logoScale ?? settings.logoScale;

  return (
    <div className="min-h-screen bg-canvas text-ink flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 bg-surface border-r border-line sticky top-0 h-screen">
        <div className="h-16 px-5 border-b border-line-subtle flex items-center justify-between">
          <LaBelleLogo
            logoUrl={activeLogoUrl}
            brandName={activeBrandName}
            logoScale={activeLogoScale}
            compact
          />
        </div>

        <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto" aria-label="Menu principal administrativo">
          {MENU_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${
                section === item.id
                  ? 'bg-surface-soft text-brand-ink font-semibold'
                  : 'text-ink-secondary hover:bg-surface-alt hover:text-ink'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="p-3 border-t border-line-subtle space-y-2">
          <p className="text-[11px] text-ink-muted px-2 truncate">{adminDisplayEmail}</p>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setViewMode('public')}
              className="flex-1 px-2.5 py-2 rounded-lg border border-line-strong text-xs font-medium text-ink-secondary hover:bg-surface-alt whitespace-nowrap"
            >
              Ver Vitrine
            </button>
            <button
              type="button"
              onClick={async () => {
                if (firebaseUser) await signOutAdmin();
                setAdminBearerToken(null);
                setLocalAdminToken(null);
                setLocalAdminProfile(null);
                setViewMode('public');
              }}
              aria-label="Sair do painel administrativo"
              className="p-2 rounded-lg border border-line-strong text-[#DC2626] dark:text-[#FCA5A5] hover:bg-[#FEF2F2] dark:hover:bg-[#3A161D]"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/45"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-surface h-full flex flex-col border-r border-line">
            <div className="h-16 px-4 border-b border-line-subtle flex items-center justify-between">
              <LaBelleLogo
                logoUrl={activeLogoUrl}
                brandName={activeBrandName}
                logoScale={activeLogoScale}
                compact
              />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Fechar menu"
                className="p-2 text-ink-secondary"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
              {MENU_ITEMS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSection(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium ${
                    section === item.id
                      ? 'bg-surface-soft text-brand-ink font-semibold'
                      : 'text-ink-secondary'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 h-16 bg-surface/95 backdrop-blur-sm border-b border-line px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menu administrativo"
              className="lg:hidden p-2 rounded-lg border border-line-strong text-ink-secondary"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="text-xs text-ink-muted truncate">
              <span>LA’BELLE</span>
              <span className="mx-1.5">/</span>
              <strong className="text-ink font-semibold">{currentMenuLabel}</strong>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              aria-label="Abrir busca rápida de comandos (Ctrl+K)"
              className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-line-strong bg-surface-alt text-xs text-ink-secondary hover:text-ink transition-colors whitespace-nowrap"
            >
              <Search className="w-3.5 h-3.5 text-ink-muted" />
              <span>Busca Rápida</span>
              <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-surface border border-line text-ink-muted">
                Ctrl K
              </kbd>
            </button>
            <ThemeToggleButton theme={theme} onToggle={handleToggleTheme} />
            <button
              type="button"
              onClick={() => setViewMode('public')}
              className="px-3 py-1.5 rounded-lg border border-line-strong text-xs font-medium text-ink-secondary hover:bg-surface-alt whitespace-nowrap"
            >
              Catálogo Público
            </button>
            <button
              type="button"
              onClick={() => setSection('estudio')}
              className="px-3.5 py-1.5 rounded-lg bg-brand text-white text-xs font-semibold hover:bg-brand-hover whitespace-nowrap"
            >
              Estúdio IA
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {section === 'inicio' && (
            <DashboardView
              settings={settings}
              products={products}
              arts={arts}
              campaigns={campaigns}
              conversations={conversations}
              customers={customers}
              orders={orders}
              aiProviders={aiProviders}
              aiUsageLogs={aiUsageLogs}
              activityLogs={activityLogs}
              onNavigate={setSection}
              onOpenPublicCatalog={() => setViewMode('public')}
            />
          )}

          {section === 'identidade' && (
            <BrandIdentityView
              settings={settings}
              categories={categories}
              onPreviewBrand={setBrandPreview}
              onSaveSettings={handleUpdateSettings}
              onOpenPublicCatalog={() => setViewMode('public')}
            />
          )}

          {(section === 'produtos' || section === 'categorias') && (
            <ProductsView
              mode={section}
              products={products}
              categories={categories}
              onSaveProduct={handleSaveProduct}
              onDeleteProduct={handleDeleteProduct}
              onToggleProductActive={handleToggleProductActive}
              onDuplicateProduct={handleDuplicateProduct}
              onSaveCategory={handleSaveCategory}
              onDeleteCategory={handleDeleteCategory}
              onOpenInStudio={(p) => {
                setStudioProductId(p.id);
                setStudioEditArt(null);
                setSection('estudio');
              }}
            />
          )}

          {section === 'central-ia' && (
            <AiCentralView
              settings={settings}
              products={products}
              providers={aiProviders}
              usageLogs={aiUsageLogs}
              chatSessions={chatSessions}
              lastRefreshAt={lastAiRefreshAt}
              onUpdateSettings={handleUpdateSettings}
              onRefreshProviders={async () => {
                const res = await apiFetch('/api/ai/refresh-catalog', { method: 'POST' });
                const data = (await res.json()) as {
                  providers?: AiProviderStatus[];
                  refreshedAt?: string;
                  report?: string[];
                };
                if (data.providers) setAiProviders(data.providers);
                if (data.refreshedAt) setLastAiRefreshAt(data.refreshedAt);
                await logActivity('Catálogo de modelos IA atualizado', 'Central de IAs', 'Sincronização de provedores');
                return data.report || [];
              }}
              onToggleProvider={async (providerId: AiProviderId, enabled: boolean) => {
                const res = await apiFetch(`/api/ai/providers/${providerId}/toggle`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ enabled }),
                });
                const data = (await res.json()) as { providers?: AiProviderStatus[] };
                if (data.providers) setAiProviders(data.providers);
              }}
              onRecordAiUsage={handleRecordAiUsage}
              onSaveChatSession={handleSaveChatSession}
            />
          )}

          {section === 'estudio' && (
            <StudioHubView
              settings={settings}
              products={products}
              providers={aiProviders}
              arts={arts}
              adminToken={localAdminToken}
              initialProductId={studioProductId}
              initialArt={studioEditArt}
              studioProjects={studioProjects}
              mioloTemplates={mioloTemplates}
              mockupScenarios={mockupScenarios}
              onSaveArt={handleSaveArt}
              onRecordAiUsage={handleRecordAiUsage}
              onUpsertStudioProject={async (proj) => {
                setStudioProjects((prev) => {
                  const exists = prev.some((p) => p.id === proj.id);
                  const next = exists ? prev.map((p) => (p.id === proj.id ? proj : p)) : [proj, ...prev];
                  try {
                    localStorage.setItem('labelle_studio_projects_v1', JSON.stringify(next));
                  } catch {
                    // ignore storage quota
                  }
                  return next;
                });
                if (isFirebaseAdmin) {
                  const { id, createdAt: _c, updatedAt: _u, ...payload } = proj;
                  void _c;
                  void _u;
                  await createFirestoreDoc('studioProjects', id, payload as unknown as Record<string, unknown>);
                }
                await logActivity('Projeto salvo no Estúdio Criativo', 'Estúdio Criativo', `${proj.title} (v${proj.currentVersion})`);
              }}
              onUpsertMioloTemplate={async (tpl) => {
                setMioloTemplates((prev) => {
                  const exists = prev.some((t) => t.id === tpl.id);
                  const next = exists ? prev.map((t) => (t.id === tpl.id ? tpl : t)) : [tpl, ...prev];
                  try {
                    localStorage.setItem('labelle_miolo_templates_v1', JSON.stringify(next));
                  } catch {
                    // ignore
                  }
                  return next;
                });
                if (isFirebaseAdmin) {
                  const { id, createdAt: _c, updatedAt: _u, ...payload } = tpl;
                  void _c;
                  void _u;
                  await createFirestoreDoc('mioloTemplates', id, payload as unknown as Record<string, unknown>);
                }
                await logActivity('Modelo de miolo salvo', 'Estúdio Criativo', tpl.name);
              }}
              onDeleteMioloTemplate={async (id) => {
                setMioloTemplates((prev) => {
                  const next = prev.filter((t) => t.id !== id);
                  try {
                    localStorage.setItem('labelle_miolo_templates_v1', JSON.stringify(next));
                  } catch {
                    // ignore
                  }
                  return next;
                });
                if (isFirebaseAdmin) {
                  await deleteFirestoreDoc('mioloTemplates', id);
                }
              }}
              onUpsertMockupScenario={async (scenario) => {
                setMockupScenarios((prev) => {
                  const exists = prev.some((s) => s.id === scenario.id);
                  const next = exists ? prev.map((s) => (s.id === scenario.id ? scenario : s)) : [scenario, ...prev];
                  try {
                    localStorage.setItem('labelle_mockup_scenarios_v1', JSON.stringify(next));
                  } catch {
                    // ignore
                  }
                  return next;
                });
                if (isFirebaseAdmin) {
                  const { id, createdAt: _c, ...payload } = scenario;
                  void _c;
                  await createFirestoreDoc('mockupScenarios', id, payload as unknown as Record<string, unknown>);
                }
              }}
            />
          )}

          {section === 'whatsapp' && (
            <WhatsAppView
              settings={settings}
              products={products}
              providers={aiProviders}
              conversations={conversations}
              quickReplies={quickReplies}
              whatsappConnected={integrationsSummary.whatsapp.connected}
              onCreateConversation={handleCreateConversation}
              onSendMessage={handleSendWhatsAppMessage}
              onMarkRead={handleMarkWhatsAppRead}
              onToggleArchive={handleToggleWhatsAppArchive}
              onAddQuickReply={handleAddQuickReply}
              onRecordAiUsage={handleRecordAiUsage}
            />
          )}

          {section === 'clientes-pedidos' && (
            <CustomersOrdersView
              customers={customers}
              orders={orders}
              products={products}
              onSaveCustomer={handleSaveCustomer}
              onDeleteCustomer={handleDeleteCustomer}
              onSaveOrder={handleSaveOrder}
              onUpdateOrderStatus={handleUpdateOrderStatus}
              onDeleteOrder={handleDeleteOrder}
            />
          )}

          {(section === 'campanhas' || section === 'biblioteca' || section === 'redes-sociais') && (
            <MarketingSuiteView
              mode={section}
              settings={settings}
              products={products}
              campaigns={campaigns}
              arts={arts}
              metaSocialStatus={integrationsSummary.social}
              onSaveCampaign={handleSaveCampaign}
              onDeleteCampaign={handleDeleteCampaign}
              onEditArtInStudio={(art) => {
                setStudioEditArt(art);
                setStudioProductId(art.productId || null);
                setSection('estudio');
              }}
              onDuplicateArt={handleDuplicateArt}
              onDeleteArt={handleDeleteArt}
              onRecordAiUsage={handleRecordAiUsage}
            />
          )}

          {(section === 'catalogo' || section === 'integracoes' || section === 'configuracoes') && (
            <IntegrationsSettingsView
              mode={section}
              settings={settings}
              providers={aiProviders}
              integrationsSummary={integrationsSummary}
              activityLogs={activityLogs}
              onUpdateSettings={handleUpdateSettings}
              onExportBackup={handleExportBackup}
              onOpenPublicCatalog={() => setViewMode('public')}
            />
          )}
        </main>
      </div>

      <CommandPalette
        open={commandPaletteOpen}
        theme={theme}
        products={products}
        menuItems={MENU_ITEMS}
        onClose={() => setCommandPaletteOpen(false)}
        onNavigate={setSection}
        onOpenProductInStudio={(p) => {
          setStudioProductId(p.id);
          setStudioEditArt(null);
          setSection('estudio');
        }}
        onToggleTheme={handleToggleTheme}
        onOpenPublicCatalog={() => setViewMode('public')}
        onExportBackup={handleExportBackup}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LaBellePlatform />
    </ErrorBoundary>
  );
}
