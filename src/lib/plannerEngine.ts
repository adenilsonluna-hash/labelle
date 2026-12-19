import type {
  GeneratedMioloPage,
  MioloLeafType,
  MioloTemplateRecord,
  NotebookModelId,
  NotebookProjectConfig,
  PlannerLayoutId,
  PlannerMioloConfig,
} from '../types';

export const MONTH_NAMES_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
] as const;

export const WEEKDAY_SHORT_PT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const;
export const WEEKDAY_LONG_PT = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
] as const;

export const PLANNER_LAYOUT_OPTIONS: Array<{
  id: PlannerLayoutId;
  label: string;
  description: string;
  defaultDated: boolean;
}> = [
  { id: 'diaria-1pp', label: 'Agenda Diária (1 dia por página)', description: 'Horários, prioridades e notas diárias completas.', defaultDated: true },
  { id: 'diaria-2pp', label: 'Agenda 2 Dias por Página', description: 'Compacta e prática para o dia a dia.', defaultDated: true },
  { id: 'semanal-horizontal', label: 'Agenda Semanal Horizontal', description: 'Visão semanal limpa em faixas horizontais.', defaultDated: true },
  { id: 'semanal-vertical', label: 'Agenda Semanal Vertical', description: 'Colunas diárias para blocos de horários.', defaultDated: true },
  { id: 'mensal', label: 'Planner Mensal', description: 'Visão de calendário mensal + metas do mês.', defaultDated: true },
  { id: 'anual', label: 'Visão Anual Completa', description: 'Calendário 12 meses + metas trimestrais.', defaultDated: true },
  { id: 'permanente', label: 'Agenda Permanente (Sem Datas)', description: 'Usável em qualquer ano sem perder páginas.', defaultDated: false },
  { id: 'escolar', label: 'Agenda Escolar', description: 'Horário de aulas, provas, trabalhos e recados.', defaultDated: true },
  { id: 'executiva', label: 'Agenda Executiva', description: 'Reuniões, metas comerciais e controle de entregas.', defaultDated: true },
  { id: 'financeira', label: 'Planner Financeiro', description: 'Entradas, saídas, reservas e balanço mensal.', defaultDated: true },
  { id: 'planejamento-pessoal', label: 'Planejamento Pessoal', description: 'Autocuidado, hábitos, gratidão e rotina.', defaultDated: true },
  { id: 'estudos', label: 'Planner de Estudos', description: 'Cronograma, revisões, simulados e leituras.', defaultDated: true },
  { id: 'organizacao', label: 'Planner de Organização', description: 'Checklists, projetos e tarefas por prioridade.', defaultDated: false },
];

export const MIOLO_LEAF_OPTIONS: Array<{
  id: MioloLeafType;
  label: string;
  shortHint: string;
}> = [
  { id: 'diario', label: 'Planejamento Diário', shortHint: 'Horários + prioridades + notas' },
  { id: 'semanal', label: 'Planejamento Semanal', shortHint: '7 blocos da semana + foco' },
  { id: 'mensal', label: 'Planejamento Mensal', shortHint: 'Grade mensal + objetivos' },
  { id: 'financeiro', label: 'Controle Financeiro', shortHint: 'Receitas, despesas e saldo' },
  { id: 'metas', label: 'Metas e Sonhos', shortHint: 'Plano de ação e marcos' },
  { id: 'habitos', label: 'Rastreador de Hábitos', shortHint: 'Grade de 31 dias' },
  { id: 'tarefas', label: 'Lista de Tarefas', shortHint: 'Checklist por prioridade' },
  { id: 'estudos', label: 'Estudos e Revisões', shortHint: 'Matérias, tópicos e status' },
  { id: 'anotacoes', label: 'Anotações Livres', shortHint: 'Cabeçalho delicado + espaço' },
  { id: 'contatos', label: 'Contatos Importantes', shortHint: 'Nome, telefone e observação' },
  { id: 'senhas', label: 'Logins e Acessos', shortHint: 'Serviço, usuário e lembrete' },
  { id: 'leituras', label: 'Controle de Leituras', shortHint: 'Livros, notas e avaliação' },
  { id: 'organizacao', label: 'Organização de Projetos', shortHint: 'Etapas, prazos e entregas' },
  { id: 'pautada', label: 'Folha Pautada', shortHint: 'Linhas suaves de 7mm' },
  { id: 'pontilhada', label: 'Folha Pontilhada (Bullet)', shortHint: 'Grade de pontos 5mm' },
  { id: 'quadriculada', label: 'Folha Quadriculada', shortHint: 'Grade fina 5mm' },
  { id: 'em-branco', label: 'Folha Em Branco', shortHint: 'Moldura sutil ou limpa' },
];

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function getDaysInMonth(year: number, month1To12: number): number {
  const m = Math.max(1, Math.min(12, Math.floor(month1To12)));
  if (m === 2) return isLeapYear(year) ? 29 : 28;
  if ([4, 6, 9, 11].includes(m)) return 30;
  return 31;
}

/**
 * Anonymous Gregorian algorithm (Meeus/Jones/Butcher) for Easter Sunday.
 */
export function computeEasterDate(year: number): { month: number; day: number } {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return { month, day };
}

function addDaysToYmd(year: number, month: number, day: number, deltaDays: number): { month: number; day: number } {
  const dt = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return { month: dt.getUTCMonth() + 1, day: dt.getUTCDate() };
}

function getNthWeekdayOfMonth(year: number, month: number, weekday0Sun: number, nth: number): number {
  const firstDow = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const offset = (weekday0Sun - firstDow + 7) % 7;
  return 1 + offset + (nth - 1) * 7;
}

export interface HolidayEntry {
  month: number;
  day: number;
  label: string;
  kind: 'nacional' | 'comercial' | 'personalizada';
}

export function getBrazilianHolidays(
  year: number,
  includeCommercial = true
): HolidayEntry[] {
  const easter = computeEasterDate(year);
  const carnaval = addDaysToYmd(year, easter.month, easter.day, -47);
  const sextaSanta = addDaysToYmd(year, easter.month, easter.day, -2);
  const corpusChristi = addDaysToYmd(year, easter.month, easter.day, 60);

  const list: HolidayEntry[] = [
    { month: 1, day: 1, label: 'Confraternização Universal', kind: 'nacional' },
    { month: carnaval.month, day: carnaval.day, label: 'Carnaval', kind: 'nacional' },
    { month: sextaSanta.month, day: sextaSanta.day, label: 'Sexta-Feira Santa', kind: 'nacional' },
    { month: easter.month, day: easter.day, label: 'Páscoa', kind: 'nacional' },
    { month: 4, day: 21, label: 'Tiradentes', kind: 'nacional' },
    { month: 5, day: 1, label: 'Dia do Trabalho', kind: 'nacional' },
    { month: corpusChristi.month, day: corpusChristi.day, label: 'Corpus Christi', kind: 'nacional' },
    { month: 9, day: 7, label: 'Independência do Brasil', kind: 'nacional' },
    { month: 10, day: 12, label: 'Nossa Sra. Aparecida / Dia das Crianças', kind: 'nacional' },
    { month: 11, day: 2, label: 'Finados', kind: 'nacional' },
    { month: 11, day: 15, label: 'Proclamação da República', kind: 'nacional' },
    { month: 11, day: 20, label: 'Dia da Consciência Negra', kind: 'nacional' },
    { month: 12, day: 25, label: 'Natal', kind: 'nacional' },
  ];

  if (includeCommercial) {
    list.push(
      { month: 3, day: 8, label: 'Dia Internacional da Mulher', kind: 'comercial' },
      { month: 5, day: getNthWeekdayOfMonth(year, 5, 0, 2), label: 'Dia das Mães', kind: 'comercial' },
      { month: 6, day: 12, label: 'Dia dos Namorados', kind: 'comercial' },
      { month: 8, day: getNthWeekdayOfMonth(year, 8, 0, 2), label: 'Dia dos Pais', kind: 'comercial' },
      { month: 10, day: 15, label: 'Dia dos Professores', kind: 'comercial' }
    );
  }

  return list.sort((a, b) => a.month - b.month || a.day - b.day);
}

export function formatIsoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function getDefaultPlannerConfig(year = new Date().getFullYear() + 1): PlannerMioloConfig {
  return {
    title: `Agenda LA’BELLE ${year}`,
    layoutId: 'diaria-2pp',
    dated: true,
    year,
    startMonth: 1,
    endMonth: 12,
    formatId: 'A5',
    widthMm: 148,
    heightMm: 210,
    orientation: 'portrait',
    includeBrazilianHolidays: true,
    includeCommercialDates: true,
    customDates: [],
    includeMonthlyDividers: true,
    includeIndexPage: true,
    includePageNumbers: true,
    frontLeafType: 'diario',
    backLeafType: 'anotacoes',
    accentColor: '#9874B8',
    paperGsm: 90,
    bindingType: 'wire-o',
    bindingMarginMm: 15,
    outerMarginMm: 10,
    bleedMm: 3,
    impositionMode: 'duplex',
  };
}

export function generateAnnualPlannerPages(config: PlannerMioloConfig): GeneratedMioloPage[] {
  const pages: GeneratedMioloPage[] = [];
  const startMonth = Math.max(1, Math.min(12, Math.floor(config.startMonth)));
  const endMonth = Math.max(startMonth, Math.min(12, Math.floor(config.endMonth)));

  const holidayMap = new Map<string, string[]>();
  if (config.dated && config.includeBrazilianHolidays) {
    for (const h of getBrazilianHolidays(config.year, config.includeCommercialDates)) {
      const key = `${h.month}-${h.day}`;
      const existing = holidayMap.get(key) || [];
      existing.push(h.label);
      holidayMap.set(key, existing);
    }
  }
  for (const cd of config.customDates) {
    const key = `${cd.month}-${cd.day}`;
    const existing = holidayMap.get(key) || [];
    existing.push(cd.label);
    holidayMap.set(key, existing);
  }

  const pushPage = (
    partial: Omit<GeneratedMioloPage, 'pageNumber' | 'side' | 'bindingEdge'>
  ) => {
    const pageNumber = pages.length + 1;
    const isFront = pageNumber % 2 === 1;
    pages.push({
      ...partial,
      pageNumber,
      side: isFront ? 'front' : 'back',
      bindingEdge: isFront ? 'left' : 'right',
    });
  };

  // Opening sheet + Dados Pessoais
  pushPage({
    kind: 'cover-sheet',
    title: config.title || 'Planner LA’BELLE',
    subtitle: config.dated ? `Edição ${config.year} · Dados Pessoais` : 'Edição Permanente · Dados Pessoais',
    leafType: 'anotacoes',
  });

  if (config.includeIndexPage) {
    pushPage({
      kind: 'index',
      title: config.dated ? `Calendário & Visão ${config.year}` : 'Índice e Planejamento Anual',
      subtitle: config.dated
        ? `${isLeapYear(config.year) ? 'Ano Bissexto (366 dias)' : 'Ano Regular (365 dias)'} · Datas importantes`
        : 'Metas, datas especiais e visão geral',
      leafType: 'metas',
    });
  }

  // Non-dated (permanent / custom front-back leaf repeat)
  if (!config.dated || config.layoutId === 'permanente' || config.layoutId === 'organizacao') {
    const totalSpreads = 24;
    for (let i = 0; i < totalSpreads; i++) {
      pushPage({
        kind: 'leaf',
        title: `${MIOLO_LEAF_OPTIONS.find((l) => l.id === config.frontLeafType)?.label || 'Frente'} · Folha ${i + 1}`,
        subtitle: 'Frente da folha (personalizável)',
        leafType: config.frontLeafType,
      });
      pushPage({
        kind: 'leaf',
        title: `${MIOLO_LEAF_OPTIONS.find((l) => l.id === config.backLeafType)?.label || 'Verso'} · Folha ${i + 1}`,
        subtitle: 'Verso da folha (personalizável)',
        leafType: config.backLeafType,
      });
    }
    return pages;
  }

  // Dated annual generation across requested months
  for (let m = startMonth; m <= endMonth; m++) {
    const monthName = MONTH_NAMES_PT[m - 1];
    const daysCount = getDaysInMonth(config.year, m);

    if (config.includeMonthlyDividers) {
      pushPage({
        kind: 'divider',
        title: `${monthName} ${config.year}`,
        subtitle: `Divisória Mensal · ${daysCount} dias`,
        leafType: 'mensal',
        month: m,
      });
    }

    const dayEntries = Array.from({ length: daysCount }, (_, idx) => {
      const day = idx + 1;
      const dow = new Date(Date.UTC(config.year, m - 1, day)).getUTCDay();
      return {
        iso: formatIsoDate(config.year, m, day),
        day,
        weekdayShort: WEEKDAY_SHORT_PT[dow],
        weekdayLong: WEEKDAY_LONG_PT[dow],
        monthName,
        holidays: holidayMap.get(`${m}-${day}`) || [],
      };
    });

    if (config.layoutId === 'mensal' || config.layoutId === 'anual') {
      pushPage({
        kind: 'calendar',
        title: `${monthName} ${config.year}`,
        subtitle: 'Visão Mensal Completa',
        leafType: 'mensal',
        month: m,
        dates: dayEntries,
      });
      pushPage({
        kind: 'leaf',
        title: `${monthName} · ${MIOLO_LEAF_OPTIONS.find((l) => l.id === config.backLeafType)?.label || 'Notas'}`,
        subtitle: 'Verso mensal personalizado',
        leafType: config.backLeafType,
        month: m,
      });
    } else if (config.layoutId === 'financeira') {
      pushPage({
        kind: 'leaf',
        title: `Financeiro · ${monthName} ${config.year}`,
        subtitle: 'Entradas, despesas fixas e metas',
        leafType: 'financeiro',
        month: m,
        dates: dayEntries.slice(0, 7),
      });
      pushPage({
        kind: 'leaf',
        title: `Balanço & Reservas · ${monthName}`,
        subtitle: 'Fechamento mensal e anotações',
        leafType: config.backLeafType === 'diario' ? 'financeiro' : config.backLeafType,
        month: m,
      });
    } else if (
      config.layoutId === 'semanal-horizontal' ||
      config.layoutId === 'semanal-vertical' ||
      config.layoutId === 'escolar' ||
      config.layoutId === 'estudos' ||
      config.layoutId === 'planejamento-pessoal'
    ) {
      // Group into weeks of 7 days
      for (let i = 0; i < dayEntries.length; i += 7) {
        const chunk = dayEntries.slice(i, i + 7);
        const first = chunk[0];
        const last = chunk[chunk.length - 1];
        const preferredLeaf: MioloLeafType =
          config.layoutId === 'estudos'
            ? 'estudos'
            : config.layoutId === 'planejamento-pessoal'
              ? 'habitos'
              : 'semanal';
        pushPage({
          kind: 'dated-page',
          title: `${monthName} · ${first.day} a ${last.day}`,
          subtitle: `Semana · ${config.year}`,
          leafType: preferredLeaf,
          month: m,
          dates: chunk,
        });
        if (config.backLeafType !== 'semanal') {
          pushPage({
            kind: 'leaf',
            title: `${monthName} · ${MIOLO_LEAF_OPTIONS.find((l) => l.id === config.backLeafType)?.label || 'Verso'}`,
            subtitle: `Verso da semana ${first.day}–${last.day}`,
            leafType: config.backLeafType,
            month: m,
          });
        }
      }
    } else if (config.layoutId === 'diaria-2pp') {
      for (let i = 0; i < dayEntries.length; i += 2) {
        const chunk = dayEntries.slice(i, i + 2);
        pushPage({
          kind: 'dated-page',
          title:
            chunk.length === 2
              ? `${chunk[0].day} e ${chunk[1].day} de ${monthName}`
              : `${chunk[0].day} de ${monthName}`,
          subtitle: `${chunk.map((c) => c.weekdayShort).join(' · ')} · ${config.year}`,
          leafType: config.frontLeafType === 'em-branco' ? 'diario' : config.frontLeafType,
          month: m,
          dates: chunk,
        });
      }
    } else {
      // diaria-1pp or executiva (1 full day per page)
      for (const entry of dayEntries) {
        pushPage({
          kind: 'dated-page',
          title: `${entry.day} de ${monthName} · ${entry.weekdayLong}`,
          subtitle: entry.holidays.length > 0 ? entry.holidays.join(' • ') : `${config.year}`,
          leafType: config.frontLeafType === 'em-branco' ? 'diario' : config.frontLeafType,
          month: m,
          dates: [entry],
        });
      }
    }
  }

  return pages;
}

/**
 * Reorders pages for real print workflows:
 * - 'single': sequential 1..N
 * - 'duplex': ensures even page count for clean front/back printing
 * - 'booklet': pads to multiple of 4 and outputs saddle-stitch imposition order [N, 1, 2, N-1, ...]
 */
export function imposePagesForPrint(
  pages: GeneratedMioloPage[],
  mode: 'single' | 'duplex' | 'booklet'
): GeneratedMioloPage[] {
  if (mode === 'single') return [...pages];

  const padded = [...pages];
  const createBlank = (num: number): GeneratedMioloPage => ({
    pageNumber: num,
    kind: 'blank',
    side: num % 2 === 1 ? 'front' : 'back',
    bindingEdge: num % 2 === 1 ? 'left' : 'right',
    title: 'Página em Branco (Ajuste de Impressão)',
    leafType: 'em-branco',
  });

  if (mode === 'duplex') {
    if (padded.length % 2 !== 0) {
      padded.push(createBlank(padded.length + 1));
    }
    return padded;
  }

  // Booklet (saddle-stitch signatures: multiples of 4)
  while (padded.length % 4 !== 0) {
    padded.push(createBlank(padded.length + 1));
  }

  const imposed: GeneratedMioloPage[] = [];
  let left = 0;
  let right = padded.length - 1;
  while (left < right) {
    // Sheet front: [last, first]
    imposed.push(padded[right], padded[left]);
    left++;
    right--;
    // Sheet back: [second, second-to-last]
    if (left < right) {
      imposed.push(padded[left], padded[right]);
      left++;
      right--;
    }
  }
  return imposed;
}

export const DEFAULT_MIOLO_TEMPLATES: MioloTemplateRecord[] = [
  {
    id: 'tpl-agenda-boutique-2026',
    name: 'Agenda Boutique 2 Dias/Página',
    category: 'Agendas Anuais',
    description: 'Miolo A5 90g datado com feriados nacionais, divisórias mensais e margens para wire-o.',
    config: getDefaultPlannerConfig(2026),
    isDefault: true,
    isFavorite: true,
    createdAt: '2026-01-01T12:00:00.000Z',
    updatedAt: '2026-01-01T12:00:00.000Z',
  },
  {
    id: 'tpl-planner-semanal-lilas',
    name: 'Planner Semanal + Hábitos',
    category: 'Planners',
    description: 'Frente semanal horizontal + verso rastreador de hábitos e anotações.',
    config: {
      ...getDefaultPlannerConfig(2026),
      title: 'Planner Semanal LA’BELLE',
      layoutId: 'semanal-horizontal',
      frontLeafType: 'semanal',
      backLeafType: 'habitos',
      accentColor: '#9874B8',
    },
    isFavorite: true,
    createdAt: '2026-01-01T12:00:00.000Z',
    updatedAt: '2026-01-01T12:00:00.000Z',
  },
  {
    id: 'tpl-planner-financeiro',
    name: 'Planner Financeiro Empreendedora',
    category: 'Financeiro',
    description: 'Controle mensal de entradas, saídas, investimentos e metas de faturamento.',
    config: {
      ...getDefaultPlannerConfig(2026),
      title: 'Planner Financeiro Boutique',
      layoutId: 'financeira',
      frontLeafType: 'financeiro',
      backLeafType: 'metas',
      accentColor: '#D8C2A0',
    },
    createdAt: '2026-01-01T12:00:00.000Z',
    updatedAt: '2026-01-01T12:00:00.000Z',
  },
  {
    id: 'tpl-miolo-permanente-pautado',
    name: 'Miolo Permanente (Diário + Pontilhado)',
    category: 'Permanentes',
    description: 'Sem datas fixas: frente planejamento diário e verso pontilhado 5mm.',
    config: {
      ...getDefaultPlannerConfig(2026),
      title: 'Planner Permanente LA’BELLE',
      layoutId: 'permanente',
      dated: false,
      frontLeafType: 'diario',
      backLeafType: 'pontilhada',
      accentColor: '#9874B8',
    },
    createdAt: '2026-01-01T12:00:00.000Z',
    updatedAt: '2026-01-01T12:00:00.000Z',
  },
];

export const NOTEBOOK_MODEL_PRESETS: Record<
  NotebookModelId,
  {
    label: string;
    description: string;
    isHealthEditorial?: boolean;
    defaultConfig: NotebookProjectConfig;
  }
> = {
  'caderneta-saude-bebe': {
    label: 'Caderneta de Saúde do Bebê',
    description: 'Capa personalizada + miolo editorial de acompanhamento do bebê para organização familiar.',
    isHealthEditorial: true,
    defaultConfig: {
      modelId: 'caderneta-saude-bebe',
      title: 'Caderneta de Acompanhamento do Bebê',
      childOrOwnerName: 'Helena',
      subtitle: 'Meus primeiros momentos, consultas e registros',
      themeColor: '#9874B8',
      secondaryColor: '#F5EFF9',
      accentColor: '#D8C2A0',
      formatId: 'A5',
      widthMm: 148,
      heightMm: 210,
      includePageNumbers: true,
      extraNotesPages: 6,
      sections: [
        { id: 'sec-dados', title: 'Dados do Bebê & Nascimento', subtitle: 'Nome, data, maternidade, peso e contatos da família', kind: 'dados', pages: 2, enabled: true },
        { id: 'sec-consultas', title: 'Registro de Consultas', subtitle: 'Espaço para datas, pediatra e observações da família', kind: 'consultas', pages: 8, enabled: true },
        { id: 'sec-vacinas', title: 'Lembretes de Vacinação (Controle Pessoal)', subtitle: 'Tabela livre para anotar datas e próximos retornos', kind: 'vacinas-lembrete', pages: 4, enabled: true },
        { id: 'sec-crescimento', title: 'Acompanhamento de Peso e Altura', subtitle: 'Tabela mensal de medidas e marcos do desenvolvimento', kind: 'crescimento', pages: 4, enabled: true },
        { id: 'sec-memorias', title: 'Primeiras Conquistas & Memórias', subtitle: 'Primeiro sorriso, dentinhos, passos e fotos', kind: 'memorias', pages: 6, enabled: true },
        { id: 'sec-contatos', title: 'Contatos Úteis e Emergência', subtitle: 'Pediatra, clínica, família e farmácia', kind: 'contatos', pages: 2, enabled: true },
      ],
    },
  },
  'caderneta-escolar': {
    label: 'Caderneta Escolar',
    description: 'Comunicação escola-família, horários, provas e recados diários.',
    defaultConfig: {
      modelId: 'caderneta-escolar',
      title: 'Caderneta Escolar Personalizada',
      childOrOwnerName: 'Lucas',
      subtitle: 'Ano Letivo · Recados e Rotina',
      themeColor: '#9874B8',
      secondaryColor: '#E9DDF2',
      accentColor: '#D8C2A0',
      formatId: 'A5',
      widthMm: 148,
      heightMm: 210,
      includePageNumbers: true,
      extraNotesPages: 4,
      sections: [
        { id: 'sec-aluno', title: 'Identificação do Aluno', subtitle: 'Escola, turma, professores e responsáveis', kind: 'dados', pages: 2, enabled: true },
        { id: 'sec-rotina', title: 'Grade de Horários & Atividades', subtitle: 'Aulas semanais e atividades extras', kind: 'rotina', pages: 2, enabled: true },
        { id: 'sec-recados', title: 'Recados Escola ↔ Família', subtitle: 'Folhas datáveis com espaço para assinatura', kind: 'recados', pages: 16, enabled: true },
        { id: 'sec-contatos', title: 'Autorizados para Retirada & Contatos', subtitle: 'Telefones importantes e alergias', kind: 'contatos', pages: 2, enabled: true },
      ],
    },
  },
  'caderno-acompanhamento': {
    label: 'Caderno de Acompanhamento',
    description: 'Ideal para rotina infantil, terapias, babá ou cuidados diários.',
    defaultConfig: {
      modelId: 'caderno-acompanhamento',
      title: 'Caderno de Acompanhamento Diário',
      childOrOwnerName: 'Sofia',
      subtitle: 'Alimentação, sono e cuidados com carinho',
      themeColor: '#9874B8',
      secondaryColor: '#F5EFF9',
      accentColor: '#D8C2A0',
      formatId: 'A5',
      widthMm: 148,
      heightMm: 210,
      includePageNumbers: true,
      extraNotesPages: 4,
      sections: [
        { id: 'sec-perfil', title: 'Perfil e Preferências', subtitle: 'Rotina ideal, alergias e orientações', kind: 'dados', pages: 2, enabled: true },
        { id: 'sec-rotina', title: 'Folhas de Rotina Diária', subtitle: 'Alimentação, descanso, humor e observações', kind: 'rotina', pages: 16, enabled: true },
        { id: 'sec-recados', title: 'Observações e Combinados', subtitle: 'Anotações rápidas entre cuidadores e família', kind: 'recados', pages: 4, enabled: true },
      ],
    },
  },
  'caderno-vacinacao': {
    label: 'Caderno de Vacinação (Organizador)',
    description: 'Organizador pessoal de datas de vacinas e exames para uso familiar.',
    isHealthEditorial: true,
    defaultConfig: {
      modelId: 'caderno-vacinacao',
      title: 'Organizador Pessoal de Vacinas e Exames',
      childOrOwnerName: 'Alice',
      subtitle: 'Controle familiar de agendamentos e retornos',
      themeColor: '#9874B8',
      secondaryColor: '#F5EFF9',
      accentColor: '#D8C2A0',
      formatId: 'A5',
      widthMm: 148,
      heightMm: 210,
      includePageNumbers: true,
      extraNotesPages: 4,
      sections: [
        { id: 'sec-dados', title: 'Identificação Pessoal', subtitle: 'Dados principais e contatos médicos', kind: 'dados', pages: 2, enabled: true },
        { id: 'sec-vacinas', title: 'Tabela Livre de Lembretes de Vacinas', subtitle: 'Data, nome da vacina, local e retorno', kind: 'vacinas-lembrete', pages: 8, enabled: true },
        { id: 'sec-consultas', title: 'Histórico de Consultas e Exames', subtitle: 'Registros livres de acompanhamento', kind: 'consultas', pages: 8, enabled: true },
      ],
    },
  },
  'diario-bebe': {
    label: 'Diário do Bebê',
    description: 'Álbum afetivo do primeiro ano com páginas para fotos e cartas.',
    defaultConfig: {
      modelId: 'diario-bebe',
      title: 'Meu Primeiro Ano · Diário do Bebê',
      childOrOwnerName: 'Gabriel',
      subtitle: 'Histórias, sorrisos e lembranças para guardar',
      themeColor: '#9874B8',
      secondaryColor: '#F5EFF9',
      accentColor: '#D8C2A0',
      formatId: 'A5',
      widthMm: 148,
      heightMm: 210,
      includePageNumbers: true,
      extraNotesPages: 4,
      sections: [
        { id: 'sec-chegada', title: 'A Minha Chegada', subtitle: 'História do nascimento e árvore da família', kind: 'dados', pages: 4, enabled: true },
        { id: 'sec-meses', title: 'Mês a Mês (1º ao 12º mês)', subtitle: 'Espaço para foto, peso, altura e descobertas', kind: 'fotos', pages: 12, enabled: true },
        { id: 'sec-memorias', title: 'Cartinhas de Quem Me Ama', subtitle: 'Mensagens especiais da família e padrinhos', kind: 'memorias', pages: 6, enabled: true },
      ],
    },
  },
  'livro-recordacoes': {
    label: 'Livro de Recordações',
    description: 'Para chá de bebê, batizado, aniversário, casamento ou bodas.',
    defaultConfig: {
      modelId: 'livro-recordacoes',
      title: 'Livro de Mensagens & Recordações',
      childOrOwnerName: 'Marina & Pedro',
      subtitle: 'Deixe seu carinho eternizado aqui',
      themeColor: '#9874B8',
      secondaryColor: '#F5EFF9',
      accentColor: '#D8C2A0',
      formatId: 'A5',
      widthMm: 148,
      heightMm: 210,
      includePageNumbers: false,
      extraNotesPages: 6,
      sections: [
        { id: 'sec-abertura', title: 'Página de Abertura Especial', subtitle: 'Data do evento e dedicatória', kind: 'dados', pages: 2, enabled: true },
        { id: 'sec-mensagens', title: 'Páginas de Mensagens dos Convidados', subtitle: 'Moldura delicada LA’BELLE com linhas suaves', kind: 'memorias', pages: 16, enabled: true },
        { id: 'sec-fotos', title: 'Espaço para Fotos Instantâneas', subtitle: 'Quadros com legenda afetiva', kind: 'fotos', pages: 6, enabled: true },
      ],
    },
  },
  'caderno-personalizado': {
    label: 'Caderno Personalizado',
    description: 'Caderno sob medida com pautas, dados pessoais e divisórias.',
    defaultConfig: {
      modelId: 'caderno-personalizado',
      title: 'Caderno Boutique Personalizado',
      childOrOwnerName: 'LA’BELLE',
      subtitle: 'Sua criatividade, nossa identidade.',
      themeColor: '#9874B8',
      secondaryColor: '#F5EFF9',
      accentColor: '#D8C2A0',
      formatId: 'A5',
      widthMm: 148,
      heightMm: 210,
      includePageNumbers: true,
      extraNotesPages: 12,
      sections: [
        { id: 'sec-dados', title: 'Folha de Rosto & Dados', subtitle: 'Identificação personalizada', kind: 'dados', pages: 2, enabled: true },
        { id: 'sec-pautada', title: 'Folhas Pautadas LA’BELLE', subtitle: 'Linhas delicadas com cabeçalho', kind: 'pautada', pages: 20, enabled: true },
        { id: 'sec-contatos', title: 'Contatos e Notas Finais', subtitle: 'Resumo e contatos úteis', kind: 'contatos', pages: 2, enabled: true },
      ],
    },
  },
};
