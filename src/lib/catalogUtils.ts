import type { Category, Order, OrderStatus, Product, QuickReply, StoreSettings } from '../types';

export const ORDER_STATUSES: OrderStatus[] = [
  'Novo',
  'Em negociação',
  'Aguardando pagamento',
  'Em produção',
  'Pronto',
  'Entregue',
  'Cancelado',
];

export const BOUTIQUE_OCCASIONS = [
  'Todas as ocasiões',
  'Dia das Mães',
  'Maternidade & Bebê',
  'Aniversários',
  'Professores',
  'Presentes Corporativos',
  'Uso Diário & Organização',
] as const;

export const INITIAL_CATEGORIES: Omit<Category, 'createdAt' | 'updatedAt'>[] = [
  { id: 'cat-canecas', name: 'Canecas personalizadas', slug: 'canecas-personalizadas', description: 'Canecas de porcelana com monogramas e artes exclusivas.', order: 1, active: true },
  { id: 'cat-agendas', name: 'Agendas e planners', slug: 'agendas-e-planners', description: 'Agendas e planners personalizados com capa dura e acabamento artesanal.', order: 2, active: true },
  { id: 'cat-cadernetas-bebe', name: 'Cadernetas de saúde do bebê', slug: 'cadernetas-de-saude-do-bebe', description: 'Cadernetas revestidas em linho com nome em relevo e fita de cetim.', order: 3, active: true },
  { id: 'cat-cadernos', name: 'Cadernos e materiais escolares', slug: 'cadernos-e-materiais-escolares', description: 'Cadernos universitários, devocionais e kits escolares personalizados.', order: 4, active: true },
  { id: 'cat-papelaria', name: 'Papelaria personalizada', slug: 'papelaria-personalizada', description: 'Blocos, cartões com selo de cera e papelaria criativa sob medida.', order: 5, active: true },
  { id: 'cat-presentes', name: 'Presentes especiais', slug: 'presentes-especiais', description: 'Caixas afetivas e mimos exclusivos prontos para emocionar.', order: 6, active: true },
  { id: 'cat-cartonagem', name: 'Cartonagem e encadernação', slug: 'cartonagem-e-encadernacao', description: 'Caixas rígidas artesanais e encadernação manual sob medida.', order: 7, active: true },
  { id: 'cat-kits', name: 'Kits personalizados', slug: 'kits-personalizados', description: 'Conjuntos coordenados em lilás, branco e acabamento champagne.', order: 8, active: true },
  { id: 'cat-sublimacao', name: 'Sublimação', slug: 'sublimacao', description: 'Squeezes, necessaires e itens personalizados por sublimação.', order: 9, active: true },
  { id: 'cat-datas', name: 'Lembranças e datas comemorativas', slug: 'lembrancas-e-datas-comemorativas', description: 'Presentes especiais para Dia das Mães, Professores, Natal e celebrações.', order: 10, active: true },
];

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  brandName: 'LA’BELLE ARTE & PERSONALIZADOS',
  slogan: 'Arte, carinho e personalidade em cada detalhe.',
  aboutText:
    'Cada produto personalizado carrega uma história, um carinho e uma lembrança. Criamos papelaria afetiva, cadernetas do bebê, canecas, cartonagem e presentes exclusivos feitos à mão sob encomenda.',
  logoUrl: '',
  logoScale: 1,
  primaryColor: '#9874B8',
  secondaryColor: '#E9DDF2',
  champagneColor: '#D8C2A0',
  coverImageUrl: '/src/assets/images/labelle_banner_boutique_1797622073301.jpg',
  promoBanners: [
    {
      id: 'banner-boutique-presentes',
      title: 'Presentes Afetivos com Acabamento Champagne',
      subtitle: 'Encomendas personalizadas com nome, monograma e embalagem presenteável LA’BELLE · 5% OFF no Pix.',
      ctaLabel: 'Explorar Presentes',
      categoryFilter: 'Presentes especiais',
      active: true,
    },
  ],
  testimonials: [
    {
      id: 'test-camila',
      authorName: 'Camila Ferreira',
      locationOrRole: 'Mãe da Manuela · São Paulo, SP',
      quote: 'A caderneta de saúde chegou impecável, com o nome em dourado champagne e o tecido lilás super delicado. Dá para sentir o carinho em cada detalhe.',
      productName: 'Caderneta de Saúde do Bebê Linho Lavanda',
    },
    {
      id: 'test-juliana',
      authorName: 'Juliana Mendonça',
      locationOrRole: 'Cliente LA’BELLE · Campinas, SP',
      quote: 'Encomendei o kit papelaria para presentear minha melhor amiga e ela se emocionou ao abrir a caixa com laço champagne. Atendimento atencioso pelo WhatsApp!',
      productName: 'Kit Papelaria Boutique & Caixa Laço Champagne',
    },
    {
      id: 'test-patricia',
      authorName: 'Patrícia Alencar',
      locationOrRole: 'Coordenadora Escolar · Belo Horizonte, MG',
      quote: 'Fizemos agendas e canecas personalizadas para o Dia dos Professores. Entrega pontual, acabamento de boutique e todos amaram.',
      productName: 'Agenda Personalizada Linho Lavanda',
    },
  ],
  whatsappNumber: '5511999999999',
  instagramUrl: 'https://instagram.com/labelleartepersonalizados',
  facebookUrl: 'https://facebook.com/labelleartepersonalizados',
  businessHours: 'Seg a Sex, das 09h às 18h · Sáb das 09h às 13h',
  paymentMethods: 'Pix (5% de desconto), Cartão de Crédito até 3x sem juros e Link de Pagamento',
  defaultProductionTime: '5 a 7 dias úteis após aprovação da arte',
  freeModeOnly: true,
  allowPaidWithConfirm: false,
  dailyAiLimit: 100,
  monthlyAiLimit: 2000,
  lgpdRetentionDays: 365,
};

export const INITIAL_PRODUCTS: Product[] = [
  {
    id: 'prod-agenda-lavanda-2026',
    name: 'Agenda Personalizada Linho Lavanda',
    slug: 'agenda-personalizada-linho-lavanda',
    category: 'Agendas e planners',
    description:
      'Agenda capa dura revestida em linho lilás suave com monograma personalizado em acabamento champagne dourado, encadernação wire-o rosé, elástico de fechamento e marcador em fita de cetim.',
    price: 118.0,
    promoPrice: 98.9,
    images: ['/src/assets/images/product_agenda_lilas_1797617256412.jpg'],
    variations: ['Miolo Datado 1 dia/pág', 'Miolo Permanente', 'Com Caixa Presente'],
    occasion: 'Uso Diário & Organização',
    available: true,
    active: true,
    featured: true,
    isLaunch: true,
    isMostWanted: true,
    isGiftSuggestion: true,
    productionTime: '5 dias úteis',
    additionalInfo: 'Miolo em papel offset 90g. Personalização com nome ou monograma na capa.',
  },
  {
    id: 'prod-caderneta-bebe-lavanda',
    name: 'Caderneta de Saúde do Bebê Linho & Champagne',
    slug: 'caderneta-saude-bebe-linho-champagne',
    category: 'Cadernetas de saúde do bebê',
    description:
      'Caderneta oficial do Ministério da Saúde encadernada artesanalmente em linho lavanda com nome do bebê e moldura botânica em hot-stamping champagne, bolso interno e fita de cetim.',
    price: 134.0,
    promoPrice: 119.9,
    images: ['/src/assets/images/product_caderneta_bebe_1797621152377.jpg'],
    variations: ['Capa Linho Lavanda', 'Capa Linho Pérola', 'Kit com Livro do Bebê'],
    occasion: 'Maternidade & Bebê',
    available: true,
    active: true,
    featured: true,
    isLaunch: true,
    isMostWanted: true,
    isGiftSuggestion: true,
    productionTime: '6 dias úteis',
    additionalInfo: 'Miolo atualizado completo + divisórias de consultas e vacinas + passante de elástico.',
  },
  {
    id: 'prod-kit-papelaria-champagne',
    name: 'Kit Papelaria Boutique & Caixa Laço Champagne',
    slug: 'kit-papelaria-boutique-caixa-champagne',
    category: 'Presentes especiais',
    description:
      'Conjunto presenteável de luxo com planner revestido em linho lilás e creme, caixa rígida artesanal com laço em fita champagne, cartões com selo de cera personalizado e caneta pérola.',
    price: 189.0,
    promoPrice: 168.0,
    images: ['/src/assets/images/product_papelaria_presente_1797621152720.jpg'],
    variations: ['Kit Completo (4 peças)', 'Planner + Caixa Rígida', 'Edição Corporativa'],
    occasion: 'Dia das Mães',
    available: true,
    active: true,
    featured: true,
    isLaunch: true,
    isMostWanted: true,
    isGiftSuggestion: true,
    productionTime: '6 dias úteis',
    additionalInfo: 'Acompanha cartão de dedicatória personalizado e embalagem boutique perfumada.',
  },
  {
    id: 'prod-caneca-porcelana-botanica',
    name: 'Caneca Porcelana Lavanda & Monograma',
    slug: 'caneca-porcelana-lavanda-monograma',
    category: 'Canecas personalizadas',
    description:
      'Caneca em porcelana branca alto brilho (325 ml) com ilustração botânica em aquarela lilás, monograma clássico personalizado e opção de caixa rígida de presente.',
    price: 54.0,
    promoPrice: 46.9,
    images: ['/src/assets/images/product_caneca_personalizada_1797617256756.jpg'],
    variations: ['Porcelana 325ml', 'Com Caixa Presente', 'Dupla de Canecas'],
    occasion: 'Professores',
    available: true,
    active: true,
    featured: true,
    isLaunch: false,
    isMostWanted: true,
    isGiftSuggestion: true,
    productionTime: '3 dias úteis',
    additionalInfo: 'Pode ir ao micro-ondas. Acompanha embalagem presenteável LA’BELLE.',
  },
  {
    id: 'prod-duo-caderno-caderneta-floral',
    name: 'Duo Caderno & Caderneta Jardim Lilás',
    slug: 'duo-caderno-caderneta-jardim-lilas',
    category: 'Cadernos e materiais escolares',
    description:
      'Conjunto artesanal com caderno capa dura 160 folhas pautadas e caderneta de bolso coordenada em estampa floral botânica branca e lilás, com detalhes delicados.',
    price: 92.0,
    promoPrice: null,
    images: ['/src/assets/images/product_caderno_floral_1797617257341.jpg'],
    variations: ['Folhas Pautadas', 'Folhas Pontilhadas', 'Com Nome na Capa'],
    occasion: 'Uso Diário & Organização',
    available: true,
    active: true,
    featured: false,
    isLaunch: true,
    isMostWanted: false,
    isGiftSuggestion: false,
    productionTime: '5 dias úteis',
    additionalInfo: 'Ideal para estudos, trabalho, devocional ou presente afetivo.',
  },
  {
    id: 'prod-caixa-cartonagem-luxo',
    name: 'Caixa Cartonagem Luxo com Laço Lilás',
    slug: 'caixa-cartonagem-luxo-laco-lilas',
    category: 'Cartonagem e encadernação',
    description:
      'Caixa rígida confeccionada à mão em papelão holandês revestido em tecido linho lavanda e branco, com laço em gorgurão e cartões de agradecimento personalizados.',
    price: 89.0,
    promoPrice: null,
    images: ['/src/assets/images/product_kit_cartonagem_1797617260432.jpg'],
    variations: ['Tamanho M (22×16cm)', 'Tamanho G (28×20cm)', 'Com Mensagem Interna'],
    occasion: 'Aniversários',
    available: true,
    active: true,
    featured: true,
    isLaunch: false,
    isMostWanted: false,
    isGiftSuggestion: true,
    productionTime: '6 dias úteis',
    additionalInfo: 'Personalizamos a mensagem interna da tampa e as cores do laço.',
  },
  {
    id: 'prod-kit-sublimacao-comemorativo',
    name: 'Kit Mimo Comemorativo Squeeze & Saquinho',
    slug: 'kit-mimo-comemorativo-squeeze-saquinho',
    category: 'Lembranças e datas comemorativas',
    description:
      'Kit presente completo contendo garrafa térmica sublimada com arte floral exclusiva, saquinho de cetim coordenado e cartão de homenagem personalizado.',
    price: 129.0,
    promoPrice: 112.0,
    images: ['/src/assets/images/product_sublimacao_mimo_1797617258504.jpg'],
    variations: ['Unidade Personalizada', 'Kit com 5 unidades', 'Kit Corporativo (10+)'],
    occasion: 'Presentes Corporativos',
    available: true,
    active: true,
    featured: true,
    isLaunch: true,
    isMostWanted: false,
    isGiftSuggestion: true,
    productionTime: '5 dias úteis',
    additionalInfo: 'Desconto progressivo para encomendas corporativas, Dia das Mães e Dia dos Professores.',
  },
];

export const INITIAL_QUICK_REPLIES: Omit<QuickReply, 'createdAt' | 'updatedAt'>[] = [
  {
    id: 'qr-boas-vindas',
    category: 'Boas-vindas',
    title: 'Saudação Inicial LA’BELLE',
    body: 'Olá! Seja muito bem-vinda(o) à LA’BELLE Arte & Personalizados. Sua criatividade, nossa identidade! Como posso ajudar você hoje?',
  },
  {
    id: 'qr-catalogo',
    category: 'Catálogo',
    title: 'Envio do Catálogo Digital',
    body: 'Nosso catálogo digital completo com fotos, prazos e valores atualizados está disponível aqui. Qual peça ou tema você gostaria de personalizar?',
  },
  {
    id: 'qr-prazos',
    category: 'Prazos',
    title: 'Prazo de Produção Artesanal',
    body: 'Nossos produtos são feitos sob encomenda com acabamento artesanal. O prazo médio de produção é de 5 a 7 dias úteis após a aprovação da arte.',
  },
  {
    id: 'qr-pagamento',
    category: 'Formas de pagamento',
    title: 'Condições de Pagamento',
    body: 'Aceitamos Pix (com 5% de desconto à vista), cartão de crédito em até 3x sem juros e link de pagamento seguro. Para iniciar a produção, solicitamos 50% de sinal.',
  },
  {
    id: 'qr-encomenda',
    category: 'Encomendas',
    title: 'Dados para Personalização',
    body: 'Para montar sua prévia personalizada, me envie por favor: 1) Nome ou frase para a capa/peça; 2) Cores ou tema desejado; 3) Data em que precisa receber.',
  },
  {
    id: 'qr-pos-venda',
    category: 'Pós-venda',
    title: 'Agradecimento & Feedback',
    body: 'Oi! Passando para saber se sua encomenda LA’BELLE chegou certinha e se você amou o resultado. Obrigada por confiar no nosso trabalho!',
  },
];

export const CAMPAIGN_TEMPLATES = [
  {
    id: 'volta-as-aulas',
    theme: 'Volta às aulas',
    title: 'Volta às Aulas com Identidade Própria',
    description: 'Agendas, cadernos e etiquetas personalizadas para começar o ano letivo com encanto.',
  },
  {
    id: 'dia-das-maes',
    theme: 'Dia das Mães',
    title: 'Presentes Afetivos — Dia das Mães',
    description: 'Kits em cartonagem, canecas com monograma e papelaria exclusiva para emocionar.',
  },
  {
    id: 'dia-dos-pais',
    theme: 'Dia dos Pais',
    title: 'Dia dos Pais Personalizado',
    description: 'Canecas, cadernos executivos e kits úteis com o nome ou mensagem especial.',
  },
  {
    id: 'dia-dos-professores',
    theme: 'Dia dos Professores',
    title: 'Homenagem ao Dia dos Professores',
    description: 'Lembranças delicadas e kits sob encomenda com condições especiais para turmas.',
  },
  {
    id: 'natal',
    theme: 'Natal',
    title: 'Natal LA’BELLE — Edição Artesanal',
    description: 'Caixas rígidas, agendas do novo ano e presentes afetivos sob encomenda antecipada.',
  },
  {
    id: 'aniversarios',
    theme: 'Aniversários',
    title: 'Lembranças & Kits de Aniversário',
    description: 'Personalizados coordenados com o tema e a paleta da sua celebração.',
  },
  {
    id: 'lancamentos',
    theme: 'Lançamentos',
    title: 'Nova Coleção Lavanda Boutique',
    description: 'Apresentação oficial dos lançamentos com acabamento artesanal LA’BELLE.',
  },
  {
    id: 'promocoes',
    theme: 'Promoções',
    title: 'Semana de Condições Especiais',
    description: 'Seleção de peças com preço promocional por tempo limitado.',
  },
];

export function formatBRL(value: number): string {
  if (!Number.isFinite(value)) return 'R$ 0,00';
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
}

export function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120) || 'produto';
}

export function getEffectivePrice(product: Pick<Product, 'price' | 'promoPrice'>): number {
  if (product.promoPrice !== null && product.promoPrice > 0 && product.promoPrice < product.price) {
    return product.promoPrice;
  }
  return product.price;
}

export function isOnPromotion(product: Pick<Product, 'price' | 'promoPrice'>): boolean {
  return product.promoPrice !== null && product.promoPrice > 0 && product.promoPrice < product.price;
}

export function buildProductDirectUrl(baseUrl: string, product: Pick<Product, 'id' | 'slug'>): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  return `${cleanBase}/?produto=${encodeURIComponent(product.slug || product.id)}`;
}

export function buildWhatsAppOrderLink(params: {
  whatsappNumber: string;
  product: Pick<Product, 'id' | 'name' | 'slug' | 'price' | 'promoPrice' | 'productionTime'>;
  baseUrl: string;
}): { url: string; message: string } {
  const digits = params.whatsappNumber.replace(/\D/g, '') || '5511999999999';
  const effectivePrice = getEffectivePrice(params.product);
  const directLink = buildProductDirectUrl(params.baseUrl, params.product);
  const message = [
    `Olá, LA’BELLE! Tenho interesse em encomendar este produto do Catálogo Digital:`,
    ``,
    `Produto: ${params.product.name}`,
    `Valor: ${formatBRL(effectivePrice)}`,
    `Prazo estimado: ${params.product.productionTime || 'A combinar'}`,
    `Link do produto: ${directLink}`,
    ``,
    `Gostaria de saber sobre a personalização e disponibilidade!`,
  ].join('\n');

  return {
    message,
    url: `https://wa.me/${digits}?text=${encodeURIComponent(message)}`,
  };
}

export function categoryMatches(productCategory: string, selectedCategory: string): boolean {
  if (!selectedCategory || selectedCategory === 'Todas') return true;
  const prod = slugify(productCategory);
  const sel = slugify(selectedCategory);
  if (prod === sel) return true;
  return prod.startsWith(sel) || sel.startsWith(prod);
}

export function filterProducts(
  products: Product[],
  options: {
    search?: string;
    category?: string;
    occasion?: string;
    onlyActive?: boolean;
    onlyPromo?: boolean;
    onlyLaunches?: boolean;
    onlyFeatured?: boolean;
    onlyGifts?: boolean;
    onlyMostWanted?: boolean;
  }
): Product[] {
  const q = (options.search ?? '').trim().toLowerCase();
  return products.filter((p) => {
    if (options.onlyActive && !p.active) return false;
    if (options.category && !categoryMatches(p.category, options.category)) {
      return false;
    }
    if (
      options.occasion &&
      options.occasion !== 'Todas as ocasiões' &&
      (p.occasion || '') !== options.occasion
    ) {
      return false;
    }
    if (options.onlyPromo && !isOnPromotion(p)) return false;
    if (options.onlyLaunches && !p.isLaunch) return false;
    if (options.onlyFeatured && !p.featured) return false;
    if (options.onlyGifts && !p.isGiftSuggestion) return false;
    if (options.onlyMostWanted && !p.isMostWanted) return false;
    if (q) {
      const hay = `${p.name} ${p.category} ${p.occasion || ''} ${(p.variations || []).join(' ')} ${p.description} ${p.additionalInfo}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function summarizeOrdersRevenue(orders: Order[]): {
  totalActiveValue: number;
  pendingCount: number;
  inProductionCount: number;
  deliveredCount: number;
} {
  let totalActiveValue = 0;
  let pendingCount = 0;
  let inProductionCount = 0;
  let deliveredCount = 0;

  for (const order of orders) {
    if (order.status !== 'Cancelado') {
      totalActiveValue += Number(order.totalValue) || 0;
    }
    if (order.status === 'Novo' || order.status === 'Em negociação' || order.status === 'Aguardando pagamento') {
      pendingCount += 1;
    }
    if (order.status === 'Em produção' || order.status === 'Pronto') {
      inProductionCount += 1;
    }
    if (order.status === 'Entregue') {
      deliveredCount += 1;
    }
  }

  return { totalActiveValue, pendingCount, inProductionCount, deliveredCount };
}
