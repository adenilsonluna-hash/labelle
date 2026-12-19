import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeEasterDate,
  generateAnnualPlannerPages,
  getBrazilianHolidays,
  getDefaultPlannerConfig,
  getDaysInMonth,
  imposePagesForPrint,
  isLeapYear,
} from './plannerEngine';

describe('plannerEngine — calendário anual, bissextos e feriados brasileiros', () => {
  it('identifica anos bissextos e dias de fevereiro corretamente', () => {
    assert.equal(isLeapYear(2024), true);
    assert.equal(isLeapYear(2026), false);
    assert.equal(isLeapYear(2028), true);
    assert.equal(isLeapYear(2100), false);
    assert.equal(isLeapYear(2400), true);

    assert.equal(getDaysInMonth(2024, 2), 29);
    assert.equal(getDaysInMonth(2026, 2), 28);
    assert.equal(getDaysInMonth(2028, 2), 29);
    assert.equal(getDaysInMonth(2026, 4), 30);
    assert.equal(getDaysInMonth(2026, 12), 31);
  });

  it('calcula Páscoa e feriados móveis brasileiros para 2026 e 2028', () => {
    assert.deepEqual(computeEasterDate(2026), { month: 4, day: 5 });
    assert.deepEqual(computeEasterDate(2028), { month: 4, day: 16 });

    const holidays2026 = getBrazilianHolidays(2026, true);
    assert.ok(holidays2026.some((h) => h.label === 'Carnaval' && h.month === 2 && h.day === 17));
    assert.ok(holidays2026.some((h) => h.label === 'Sexta-Feira Santa' && h.month === 4 && h.day === 3));
    assert.ok(holidays2026.some((h) => h.label === 'Corpus Christi' && h.month === 6 && h.day === 4));
    assert.ok(holidays2026.some((h) => h.label === 'Dia das Mães' && h.month === 5 && h.day === 10));
    assert.ok(holidays2026.some((h) => h.label === 'Natal' && h.month === 12 && h.day === 25));
  });

  it('gera agenda diária 1 dia por página para ano bissexto com 366 dias', () => {
    const cfg = {
      ...getDefaultPlannerConfig(2028),
      layoutId: 'diaria-1pp' as const,
      includeMonthlyDividers: true,
      includeIndexPage: true,
      customDates: [{ id: 'c1', month: 3, day: 15, label: 'Aniversário LA’BELLE' }],
    };
    const pages = generateAnnualPlannerPages(cfg);
    // 1 cover-sheet + 1 index + 12 dividers + 366 dated pages = 380
    assert.equal(pages.length, 380);
    const feb29 = pages.find((p) => p.dates?.some((d) => d.iso === '2028-02-29'));
    assert.ok(feb29, '29 de fevereiro deve existir em ano bissexto');
    const customPage = pages.find((p) => p.dates?.some((d) => d.holidays.includes('Aniversário LA’BELLE')));
    assert.ok(customPage, 'Data comemorativa personalizada deve aparecer na página');
    // Alternância de margem de encadernação
    assert.equal(pages[0].bindingEdge, 'left');
    assert.equal(pages[1].bindingEdge, 'right');
  });

  it('impõe páginas em modo duplex e livreto (múltiplo de 4) corretamente', () => {
    const cfg = {
      ...getDefaultPlannerConfig(2026),
      layoutId: 'mensal' as const,
      startMonth: 1,
      endMonth: 2,
      includeMonthlyDividers: false,
      includeIndexPage: false,
    };
    const raw = generateAnnualPlannerPages(cfg);
    // 1 cover-sheet + (2 months * 2 pages) = 5 pages
    assert.equal(raw.length, 5);

    const duplex = imposePagesForPrint(raw, 'duplex');
    assert.equal(duplex.length, 6);
    assert.equal(duplex[5].kind, 'blank');

    const booklet = imposePagesForPrint(raw, 'booklet');
    assert.equal(booklet.length, 8);
    // Saddle-stitch first sheet outer side is [8, 1]
    assert.equal(booklet[0].pageNumber, 8);
    assert.equal(booklet[1].pageNumber, 1);
  });
});
