export type AdminSection =
  | 'inicio'
  | 'identidade'
  | 'produtos'
  | 'categorias'
  | 'catalogo'
  | 'central-ia'
  | 'estudio'
  | 'whatsapp'
  | 'clientes-pedidos'
  | 'campanhas'
  | 'biblioteca'
  | 'redes-sociais'
  | 'integracoes'
  | 'configuracoes';

export type OrderStatus =
  | 'Novo'
  | 'Em negociação'
  | 'Aguardando pagamento'
  | 'Em produção'
  | 'Pronto'
  | 'Entregue'
  | 'Cancelado';

export type AiTier = 'gratuito' | 'premium' | 'local';
export type AiCapability = 'text' | 'vision' | 'image_gen' | 'image_edit';
export type AiProviderId = 'google' | 'cloudflare' | 'openai' | 'anthropic' | 'ollama' | 'custom';

export interface StoreBanner {
  id: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  categoryFilter?: string;
  imageUrl?: string;
  active: boolean;
}

export interface CustomerTestimonial {
  id: string;
  authorName: string;
  locationOrRole: string;
  quote: string;
  productName?: string;
}

export interface StoreSettings {
  brandName: string;
  slogan: string;
  aboutText: string;
  logoUrl: string;
  logoScale?: number;
  primaryColor?: string;
  secondaryColor?: string;
  champagneColor?: string;
  coverImageUrl: string;
  promoBanners?: StoreBanner[];
  testimonials?: CustomerTestimonial[];
  whatsappNumber: string;
  instagramUrl: string;
  facebookUrl: string;
  businessHours: string;
  paymentMethods: string;
  defaultProductionTime: string;
  freeModeOnly: boolean;
  allowPaidWithConfirm: boolean;
  dailyAiLimit: number;
  monthlyAiLimit: number;
  lgpdRetentionDays: number;
  updatedAt?: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  order: number;
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  category: string;
  description: string;
  price: number;
  promoPrice: number | null;
  images: string[];
  variations?: string[];
  occasion?: string;
  available: boolean;
  active: boolean;
  featured: boolean;
  isLaunch?: boolean;
  isMostWanted?: boolean;
  isGiftSuggestion?: boolean;
  productionTime: string;
  additionalInfo: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email: string;
  interests: string;
  notes: string;
  consentLgpd: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Order {
  id: string;
  customerId?: string;
  customerName: string;
  customerPhone: string;
  productIds: string[];
  itemsSummary: string;
  totalValue: number;
  status: OrderStatus;
  notes: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Campaign {
  id: string;
  title: string;
  theme: string;
  copyText: string;
  whatsappMessage: string;
  instagramCaption: string;
  validUntil: string;
  productIds: string[];
  providerUsed: string;
  status: 'Rascunho' | 'Ativa' | 'Encerrada';
  createdAt?: string;
  updatedAt?: string;
}

export interface CanvasElement {
  id: string;
  type: 'text' | 'image' | 'badge' | 'logo';
  x: number;
  y: number;
  width: number;
  height: number;
  text?: string;
  fontSize?: number;
  fontFamily?: 'serif' | 'sans' | 'mono';
  fontWeight?: 'normal' | 'bold';
  color?: string;
  bgColor?: string;
  align?: 'left' | 'center' | 'right';
  imageUrl?: string;
  opacity?: number;
}

export interface CanvasState {
  width: number;
  height: number;
  formatId: string;
  backgroundColor: string;
  backgroundGradientTo: string;
  accentColor: string;
  style: string;
  elements: CanvasElement[];
}

export interface ArtAsset {
  id: string;
  title: string;
  productId?: string;
  productName?: string;
  campaignId?: string;
  format: string;
  platform: string;
  style: string;
  aiModel: string;
  imageUrl: string;
  caption: string;
  canvasStateJson?: string;
  version: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface WhatsAppMessage {
  id: string;
  direction: 'inbound' | 'outbound';
  text: string;
  mediaUrl?: string;
  mediaType?: string;
  aiAssisted?: boolean;
  deliveryStatus?: string;
  createdAt: string;
}

export interface WhatsAppConversation {
  id: string;
  contactName: string;
  contactPhone: string;
  lastMessage: string;
  unreadCount: number;
  archived: boolean;
  windowOpen: boolean;
  createdAt?: string;
  updatedAt?: string;
  messages?: WhatsAppMessage[];
}

export interface QuickReply {
  id: string;
  category: string;
  title: string;
  body: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AiModelInfo {
  id: string;
  name: string;
  provider: AiProviderId;
  tier: AiTier;
  capabilities: AiCapability[];
  freeQuotaNote: string;
  estimatedCostPerReqUsd: number;
  speedRating: 'rápido' | 'equilibrado' | 'avançado';
  available: boolean;
}

export interface AiProviderStatus {
  id: AiProviderId;
  name: string;
  description: string;
  connectionType: string;
  envVarHint: string;
  connected: boolean;
  enabled: boolean;
  tierSummary: string;
  freeQuotaInfo: string;
  limitsNote: string;
  lastCheckedAt: string | null;
  models: AiModelInfo[];
}

export interface AiUsageLog {
  id: string;
  provider: string;
  model: string;
  tier: AiTier;
  taskType: string;
  estimatedCostUsd: number;
  status: 'sucesso' | 'bloqueado' | 'erro';
  summary: string;
  createdAt: string;
}

export interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  providerUsed?: string;
  modelUsed?: string;
  imageUrl?: string;
  createdAt: string;
}

export interface AiChatSession {
  id: string;
  title: string;
  providerMode: string;
  createdAt: string;
  updatedAt: string;
  messages: AiChatMessage[];
}

export interface ActivityLog {
  id: string;
  action: string;
  module: string;
  details: string;
  actorEmail?: string;
  createdAt: string;
}

export interface OneClickCampaignPack {
  productId: string;
  productName: string;
  productLink: string;
  instagramPost: CanvasState;
  instagramStory: CanvasState;
  whatsappStatus: CanvasState;
  facebookPost: CanvasState;
  commercialCaption: string;
  broadcastMessage: string;
  providerUsed: string;
  modelUsed: string;
}

// --- LA'BELLE STUDIO CRIATIVO TYPES ---

export type StudioTabId =
  | 'criar-arte'
  | 'mockups'
  | 'papelaria'
  | 'cadernetas'
  | 'sublimacao'
  | 'producao'
  | 'biblioteca';

export type MockupCategoryId =
  | 'canecas-sublimacao'
  | 'papelaria-personalizada'
  | 'presentes-personalizados';

export type MockupGeometryType =
  | 'mug'
  | 'bottle'
  | 'tumbler'
  | 'book'
  | 'binder'
  | 'box'
  | 'tile'
  | 'pillow'
  | 'tote'
  | 'shirt'
  | 'keychain'
  | 'mousepad'
  | 'pouch';

export interface MockupProductSpec {
  id: string;
  name: string;
  category: MockupCategoryId;
  categoryLabel: string;
  geometry: MockupGeometryType;
  subtitle: string;
  widthMm: number;
  heightMm: number;
  depthMm?: number;
  bleedMm: number;
  safeMarginMm: number;
  recommendedDpi: number;
  mirrorForPrint?: boolean;
  defaultBodyColor: string;
  defaultInteriorColor?: string;
  defaultAccentColor?: string;
  supportsBackFace?: boolean;
  supportsSpine?: boolean;
  isMagicHeatReveal?: boolean;
  isCustom?: boolean;
}

export interface MockupScenario {
  id: string;
  name: string;
  category: 'clean' | 'brand' | 'studio' | 'lifestyle' | 'custom';
  bgTop: string;
  bgBottom: string;
  floorColor: string;
  accentLightColor: string;
  lightWarmth: number; // -1 cool to +1 warm
  shadowOpacity: number; // 0 to 1
  customImageUrl?: string;
  isFavorite?: boolean;
  createdAt?: string;
}

export interface ArtworkPlacement {
  imageUrl: string | null;
  backImageUrl?: string | null;
  spineColor?: string;
  scale: number; // 0.3 to 2.2
  offsetX: number; // -0.5 to 0.5
  offsetY: number; // -0.5 to 0.5
  rotationDeg: number; // -180 to 180
  fitMode: 'cover' | 'contain';
  bodyColor: string;
  interiorColor: string;
  accentColor: string;
  heatRevealPercent?: number; // For Caneca Mágica (0 = black cold, 100 = revealed hot)
}

export type MockupCameraAngle = 'front' | 'three-quarter' | 'side' | 'back' | 'top';

export type PlannerLayoutId =
  | 'diaria-1pp'
  | 'diaria-2pp'
  | 'semanal-horizontal'
  | 'semanal-vertical'
  | 'mensal'
  | 'anual'
  | 'permanente'
  | 'escolar'
  | 'executiva'
  | 'financeira'
  | 'planejamento-pessoal'
  | 'estudos'
  | 'organizacao';

export type MioloLeafType =
  | 'diario'
  | 'semanal'
  | 'mensal'
  | 'financeiro'
  | 'metas'
  | 'habitos'
  | 'tarefas'
  | 'estudos'
  | 'anotacoes'
  | 'contatos'
  | 'senhas'
  | 'leituras'
  | 'organizacao'
  | 'pautada'
  | 'pontilhada'
  | 'quadriculada'
  | 'em-branco';

export interface CustomCommemorativeDate {
  id: string;
  month: number; // 1-12
  day: number; // 1-31
  label: string;
}

export interface PlannerMioloConfig {
  title: string;
  layoutId: PlannerLayoutId;
  dated: boolean;
  year: number;
  startMonth: number; // 1-12
  endMonth: number; // 1-12
  formatId: 'A5' | 'A6' | 'B5' | 'custom';
  widthMm: number;
  heightMm: number;
  orientation: 'portrait' | 'landscape';
  includeBrazilianHolidays: boolean;
  includeCommercialDates: boolean;
  customDates: CustomCommemorativeDate[];
  includeMonthlyDividers: boolean;
  includeIndexPage: boolean;
  includePageNumbers: boolean;
  frontLeafType: MioloLeafType;
  backLeafType: MioloLeafType;
  accentColor: string;
  paperGsm: 75 | 90 | 120;
  bindingType: 'wire-o' | 'espiral' | 'costurado' | 'fichario';
  bindingMarginMm: number;
  outerMarginMm: number;
  bleedMm: number;
  impositionMode: 'single' | 'duplex' | 'booklet';
  maxPreviewPages?: number;
}

export interface GeneratedMioloPage {
  pageNumber: number;
  kind: 'cover-sheet' | 'index' | 'divider' | 'calendar' | 'dated-page' | 'leaf' | 'blank';
  side: 'front' | 'back';
  bindingEdge: 'left' | 'right';
  title: string;
  subtitle?: string;
  leafType: MioloLeafType;
  month?: number;
  dates?: Array<{
    iso: string;
    day: number;
    weekdayShort: string;
    weekdayLong: string;
    monthName: string;
    holidays: string[];
  }>;
}

export interface MioloTemplateRecord {
  id: string;
  name: string;
  category: string;
  description: string;
  config: PlannerMioloConfig;
  isDefault?: boolean;
  isFavorite?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CoverDesignSpec {
  productId: string;
  title: string;
  subtitle: string;
  personName: string;
  yearLabel: string;
  phrase: string;
  themeId: 'lilac-boutique' | 'floral-champagne' | 'minimal-chic' | 'kids-dreams' | 'executive-plum' | 'botanical-soft';
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  textColor: string;
  fontStyle: 'serif' | 'sans' | 'script';
  photoDataUrl?: string | null;
  spineText: string;
  backPhrase: string;
  showBrandSeal: boolean;
  pageCountForSpine: number;
  paperGsm: 75 | 90 | 120;
  bindingType: 'wire-o' | 'espiral' | 'costurado' | 'fichario';
}

export type NotebookModelId =
  | 'caderneta-saude-bebe'
  | 'caderneta-escolar'
  | 'caderno-acompanhamento'
  | 'caderno-vacinacao'
  | 'diario-bebe'
  | 'livro-recordacoes'
  | 'caderno-personalizado';

export interface NotebookSectionItem {
  id: string;
  title: string;
  subtitle: string;
  kind: 'dados' | 'consultas' | 'vacinas-lembrete' | 'crescimento' | 'rotina' | 'recados' | 'memorias' | 'pautada' | 'contatos' | 'fotos';
  pages: number;
  enabled: boolean;
}

export interface NotebookProjectConfig {
  modelId: NotebookModelId;
  title: string;
  childOrOwnerName: string;
  subtitle: string;
  themeColor: string;
  secondaryColor: string;
  accentColor: string;
  formatId: 'A5' | 'A6';
  widthMm: number;
  heightMm: number;
  includePageNumbers: boolean;
  extraNotesPages: number;
  coverPhotoUrl?: string | null;
  sections: NotebookSectionItem[];
}

export type ProductionFileKind =
  | 'editable-art'
  | 'presentation-mockup'
  | 'print-file'
  | 'cut-guide'
  | 'open-cover'
  | 'planner-miolo'
  | 'sublimation-mirror';

export interface PreflightItem {
  id: string;
  label: string;
  status: 'ok' | 'warning' | 'error';
  detail: string;
}

export interface PreflightReport {
  ready: boolean;
  score: number; // 0-100
  effectiveDpi: number | null;
  targetPixels: { width: number; height: number };
  items: PreflightItem[];
}

export interface StudioProjectVersion {
  version: number;
  savedAt: string;
  note: string;
  snapshotJson: string;
  previewImageUrl?: string;
}

export interface StudioProjectRecord {
  id: string;
  title: string;
  type: 'arte' | 'mockup' | 'capa' | 'agenda' | 'caderneta' | 'sublimacao';
  productId?: string;
  productName?: string;
  previewImageUrl?: string;
  favorite: boolean;
  archived: boolean;
  currentVersion: number;
  snapshotJson: string;
  versions: StudioProjectVersion[];
  createdAt: string;
  updatedAt: string;
}

