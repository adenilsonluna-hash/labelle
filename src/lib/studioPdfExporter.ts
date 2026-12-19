import { jsPDF } from 'jspdf';
import type {
  CoverDesignSpec,
  GeneratedMioloPage,
  MioloLeafType,
  MockupProductSpec,
  NotebookProjectConfig,
  PlannerMioloConfig,
} from '../types';
import { imposePagesForPrint } from './plannerEngine';
import { computeOpenCoverDimensions, mmToPixels } from './productionPreflight';

function hexToRgb(hex: string): [number, number, number] {
  const clean = (hex || '#9874B8').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0');
  const num = parseInt(full.slice(0, 6), 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function drawCropMarks(doc: jsPDF, pageW: number, pageH: number, bleed: number): void {
  if (bleed <= 0) return;
  doc.setDrawColor(140, 134, 146);
  doc.setLineWidth(0.2);
  const len = Math.min(4, Math.max(2, bleed - 0.5));
  // Top-left
  doc.line(bleed, 0.5, bleed, bleed - 0.5);
  doc.line(0.5, bleed, bleed - 0.5, bleed);
  // Top-right
  doc.line(pageW - bleed, 0.5, pageW - bleed, bleed - 0.5);
  doc.line(pageW - bleed + 0.5, bleed, pageW - 0.5, bleed);
  // Bottom-left
  doc.line(bleed, pageH - bleed + 0.5, bleed, pageH - 0.5);
  doc.line(0.5, pageH - bleed, len, pageH - bleed);
  // Bottom-right
  doc.line(pageW - bleed, pageH - bleed + 0.5, pageW - bleed, pageH - 0.5);
  doc.line(pageW - len, pageH - bleed, pageW - 0.5, pageH - bleed);
}

function drawLeafVectorContent(
  doc: jsPDF,
  page: GeneratedMioloPage,
  x: number,
  y: number,
  w: number,
  h: number,
  accentHex: string
): void {
  const [ar, ag, ab] = hexToRgb(accentHex);
  const softLine: [number, number, number] = [226, 218, 234];
  const inkMain: [number, number, number] = [57, 52, 61];
  const inkMuted: [number, number, number] = [129, 122, 134];

  if (page.kind === 'blank') return;

  // Special full-page monthly divider
  if (page.kind === 'divider') {
    doc.setFillColor(245, 239, 249);
    doc.roundedRect(x, y, w, h, 4, 4, 'F');
    doc.setDrawColor(216, 194, 160);
    doc.setLineWidth(0.5);
    doc.roundedRect(x + 4, y + 4, w - 8, h - 8, 3, 3, 'S');
    doc.setTextColor(ar, ag, ab);
    doc.setFont('times', 'bold');
    doc.setFontSize(22);
    doc.text(page.title, x + w / 2, y + h * 0.46, { align: 'center' });
    doc.setTextColor(...inkMuted);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(page.subtitle || 'LA’BELLE Papelaria Personalizada', x + w / 2, y + h * 0.54, {
      align: 'center',
    });
    return;
  }

  // Opening Cover Sheet
  if (page.kind === 'cover-sheet') {
    doc.setDrawColor(ar, ag, ab);
    doc.setLineWidth(0.45);
    doc.roundedRect(x + 2, y + 2, w - 4, h - 4, 3, 3, 'S');
    doc.setTextColor(ar, ag, ab);
    doc.setFont('times', 'bold');
    doc.setFontSize(20);
    doc.text(page.title, x + w / 2, y + 36, { align: 'center' });
    doc.setTextColor(...inkMuted);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.text(page.subtitle || 'Dados Pessoais', x + w / 2, y + 44, { align: 'center' });

    const fields = ['Nome completo:', 'Telefone / WhatsApp:', 'E-mail:', 'Instagram:', 'Em caso de emergência:', 'Observações:'];
    let fy = y + 66;
    doc.setFontSize(8.5);
    for (const label of fields) {
      doc.setTextColor(...inkMain);
      doc.text(label, x + 12, fy);
      doc.setDrawColor(...softLine);
      doc.setLineWidth(0.25);
      doc.line(x + 12, fy + 6, x + w - 12, fy + 6);
      fy += 15;
    }
    return;
  }

  // Header strip for all content leaves
  doc.setFillColor(245, 239, 249);
  doc.roundedRect(x, y, w, 13, 2, 2, 'F');
  doc.setTextColor(ar, ag, ab);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text(page.title.slice(0, 48), x + 4, y + 6);
  if (page.subtitle) {
    doc.setTextColor(...inkMuted);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.text(page.subtitle.slice(0, 62), x + 4, y + 10.8);
  }

  const bodyTop = y + 17;
  const bodyH = h - 22;
  const leaf: MioloLeafType = page.leafType;

  // Dated multi-day or daily layouts
  if (page.dates && page.dates.length > 0 && (leaf === 'diario' || leaf === 'semanal' || leaf === 'estudos')) {
    const slots = page.dates.length;
    const slotH = bodyH / slots;
    page.dates.forEach((d, idx) => {
      const sy = bodyTop + idx * slotH;
      doc.setDrawColor(ar, ag, ab);
      doc.setLineWidth(0.25);
      doc.roundedRect(x, sy, w, slotH - 2, 1.5, 1.5, 'S');

      doc.setTextColor(ar, ag, ab);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(slots <= 2 ? 9.5 : 8);
      doc.text(`${String(d.day).padStart(2, '0')} · ${d.weekdayLong}`, x + 3, sy + 5);

      if (d.holidays.length > 0) {
        doc.setTextColor(168, 120, 62);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.8);
        doc.text(d.holidays.join(' • ').slice(0, 42), x + w - 3, sy + 5, { align: 'right' });
      }

      // Inner writing lines
      const lineStep = slots === 1 ? 7 : slots === 2 ? 6.5 : 5.5;
      doc.setDrawColor(...softLine);
      doc.setLineWidth(0.2);
      for (let ly = sy + 10; ly < sy + slotH - 3.5; ly += lineStep) {
        doc.line(x + 3, ly, x + w - 3, ly);
      }
    });
    return;
  }

  // Monthly calendar grid
  if (leaf === 'mensal' || page.kind === 'calendar') {
    const cols = 7;
    const rows = 5;
    const cellW = w / cols;
    const cellH = (bodyH - 8) / rows;
    const daysHeader = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(ar, ag, ab);
    daysHeader.forEach((dh, c) => {
      doc.text(dh, x + c * cellW + cellW / 2, bodyTop + 4, { align: 'center' });
    });
    doc.setDrawColor(...softLine);
    doc.setLineWidth(0.25);
    let dayNum = 1;
    const totalDays = page.dates?.length || 31;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cx = x + c * cellW;
        const cy = bodyTop + 6 + r * cellH;
        doc.rect(cx, cy, cellW, cellH, 'S');
        if (dayNum <= totalDays) {
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7);
          doc.setTextColor(...inkMain);
          doc.text(String(dayNum), cx + 1.5, cy + 4);
          dayNum++;
        }
      }
    }
    return;
  }

  // Financial table
  if (leaf === 'financeiro') {
    const cols = [0, w * 0.16, w * 0.62, w * 0.81, w];
    const headers = ['Data', 'Descrição', 'Entrada', 'Saída'];
    doc.setFillColor(233, 221, 242);
    doc.rect(x, bodyTop, w, 7, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...inkMain);
    headers.forEach((hd, i) => doc.text(hd, x + cols[i] + 2, bodyTop + 4.8));
    doc.setDrawColor(...softLine);
    doc.setLineWidth(0.22);
    for (let ry = bodyTop + 7; ry < bodyTop + bodyH - 4; ry += 7) {
      doc.line(x, ry, x + w, ry);
    }
    cols.forEach((cx) => doc.line(x + cx, bodyTop, x + cx, bodyTop + bodyH - 4));
    return;
  }

  // Habit tracker 31-day grid
  if (leaf === 'habitos') {
    const habitRows = 10;
    const rowH = Math.min(11, (bodyH - 12) / habitRows);
    const labelW = w * 0.34;
    const dayCellW = (w - labelW) / 31;
    doc.setDrawColor(...softLine);
    doc.setLineWidth(0.2);
    for (let r = 0; r <= habitRows; r++) {
      doc.line(x, bodyTop + 6 + r * rowH, x + w, bodyTop + 6 + r * rowH);
    }
    for (let d = 0; d <= 31; d++) {
      doc.line(x + labelW + d * dayCellW, bodyTop + 6, x + labelW + d * dayCellW, bodyTop + 6 + habitRows * rowH);
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(ar, ag, ab);
    doc.text('Hábito / Rotina (31 dias)', x + 2, bodyTop + 4);
    return;
  }

  // Dotted (Bullet)
  if (leaf === 'pontilhada') {
    doc.setFillColor(186, 174, 198);
    for (let py = bodyTop + 4; py < bodyTop + bodyH - 2; py += 5) {
      for (let px = x + 3; px < x + w - 2; px += 5) {
        doc.circle(px, py, 0.25, 'F');
      }
    }
    return;
  }

  // Grid (Quadriculada)
  if (leaf === 'quadriculada') {
    doc.setDrawColor(232, 226, 238);
    doc.setLineWidth(0.15);
    for (let gy = bodyTop; gy <= bodyTop + bodyH; gy += 5) {
      doc.line(x, gy, x + w, gy);
    }
    for (let gx = x; gx <= x + w; gx += 5) {
      doc.line(gx, bodyTop, gx, bodyTop + bodyH);
    }
    return;
  }

  // Checklist / Tarefas / Metas / Leituras / Contatos / Senhas / Organização
  if (leaf === 'tarefas' || leaf === 'metas' || leaf === 'organizacao') {
    doc.setDrawColor(ar, ag, ab);
    doc.setLineWidth(0.25);
    for (let ly = bodyTop + 6; ly < bodyTop + bodyH - 4; ly += 8) {
      doc.rect(x + 2, ly - 3.2, 3.5, 3.5, 'S');
      doc.setDrawColor(...softLine);
      doc.line(x + 8, ly, x + w - 2, ly);
      doc.setDrawColor(ar, ag, ab);
    }
    return;
  }

  if (leaf === 'contatos' || leaf === 'senhas' || leaf === 'leituras') {
    const colTitles =
      leaf === 'contatos'
        ? ['Nome', 'WhatsApp / Telefone', 'Observações']
        : leaf === 'senhas'
          ? ['Plataforma / Site', 'Usuário / E-mail', 'Lembrete']
          : ['Livro / Autor', 'Status', 'Avaliação'];
    const c1 = w * 0.36;
    const c2 = w * 0.7;
    doc.setFillColor(233, 221, 242);
    doc.rect(x, bodyTop, w, 7, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...inkMain);
    doc.text(colTitles[0], x + 2, bodyTop + 4.8);
    doc.text(colTitles[1], x + c1 + 2, bodyTop + 4.8);
    doc.text(colTitles[2], x + c2 + 2, bodyTop + 4.8);
    doc.setDrawColor(...softLine);
    doc.setLineWidth(0.22);
    for (let ry = bodyTop + 7; ry < bodyTop + bodyH - 4; ry += 8) {
      doc.line(x, ry, x + w, ry);
    }
    doc.line(x + c1, bodyTop, x + c1, bodyTop + bodyH - 4);
    doc.line(x + c2, bodyTop, x + c2, bodyTop + bodyH - 4);
    return;
  }

  // Blank with subtle border
  if (leaf === 'em-branco') {
    doc.setDrawColor(235, 228, 242);
    doc.setLineWidth(0.25);
    doc.roundedRect(x, bodyTop, w, bodyH, 2, 2, 'S');
    return;
  }

  // Default: Pautada / Anotações / Diário sem datas
  doc.setDrawColor(...softLine);
  doc.setLineWidth(0.22);
  for (let ly = bodyTop + 7; ly < bodyTop + bodyH - 2; ly += 7) {
    doc.line(x + 2, ly, x + w - 2, ly);
  }
}

export function exportPlannerMioloPdf(
  config: PlannerMioloConfig,
  rawPages: GeneratedMioloPage[]
): { fileName: string; exportedPages: number } {
  const imposed = imposePagesForPrint(rawPages, config.impositionMode);
  const bleed = Math.max(0, config.bleedMm);
  const baseW = config.orientation === 'landscape' ? Math.max(config.widthMm, config.heightMm) : Math.min(config.widthMm, config.heightMm);
  const baseH = config.orientation === 'landscape' ? Math.min(config.widthMm, config.heightMm) : Math.max(config.widthMm, config.heightMm);
  const pageW = baseW + bleed * 2;
  const pageH = baseH + bleed * 2;

  const doc = new jsPDF({
    orientation: pageW > pageH ? 'landscape' : 'portrait',
    unit: 'mm',
    format: [pageW, pageH],
    compress: true,
  });

  imposed.forEach((page, idx) => {
    if (idx > 0) doc.addPage([pageW, pageH], pageW > pageH ? 'landscape' : 'portrait');
    drawCropMarks(doc, pageW, pageH, bleed);

    const leftM = bleed + (page.bindingEdge === 'left' ? config.bindingMarginMm : config.outerMarginMm);
    const rightM = bleed + (page.bindingEdge === 'right' ? config.bindingMarginMm : config.outerMarginMm);
    const topM = bleed + 10;
    const bottomM = bleed + 10;
    const contentW = Math.max(40, pageW - leftM - rightM);
    const contentH = Math.max(50, pageH - topM - bottomM);

    drawLeafVectorContent(doc, page, leftM, topM, contentW, contentH, config.accentColor);

    if (config.includePageNumbers && page.kind !== 'blank' && page.kind !== 'cover-sheet') {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(129, 122, 134);
      doc.text(
        String(page.pageNumber),
        page.bindingEdge === 'left' ? pageW - rightM : leftM,
        pageH - bleed - 4.5,
        { align: page.bindingEdge === 'left' ? 'right' : 'left' }
      );
    }
  });

  const safeSlug = (config.title || 'miolo-labelle')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  const fileName = `${safeSlug}-${config.year}-${config.impositionMode}.pdf`;
  doc.save(fileName);
  return { fileName, exportedPages: imposed.length };
}

/**
 * Renders high-resolution front, back, or open cover artwork onto a 2D Canvas.
 */
export async function renderCoverCanvasDataUrl(
  spec: CoverDesignSpec,
  face: 'front' | 'back' | 'open',
  product: MockupProductSpec
): Promise<string> {
  const openDims = computeOpenCoverDimensions({
    coverWidthMm: product.widthMm,
    coverHeightMm: product.heightMm,
    bleedMm: product.bleedMm,
    pageCount: spec.pageCountForSpine,
    paperGsm: spec.paperGsm,
    bindingType: spec.bindingType,
    dpi: 150, // crisp studio canvas speed while preserving exact proportions
  });

  const canvas = document.createElement('canvas');
  if (face === 'open') {
    canvas.width = Math.min(2800, openDims.totalWidthPx);
    canvas.height = Math.round(canvas.width * (openDims.totalHeightMm / openDims.totalWidthMm));
  } else {
    canvas.width = 1100;
    canvas.height = Math.round(1100 * (product.heightMm / product.widthMm));
  }
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, spec.secondaryColor);
  grad.addColorStop(0.55, spec.primaryColor);
  grad.addColorStop(1, spec.secondaryColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Soft decorative boutique circles/botanical watermark
  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.beginPath();
  ctx.arc(w * 0.18, h * 0.2, Math.min(w, h) * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(w * 0.84, h * 0.78, Math.min(w, h) * 0.26, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const drawPanel = async (px: number, py: number, pw: number, ph: number, panelType: 'front' | 'back') => {
    // Elegant champagne frame
    const pad = Math.round(Math.min(pw, ph) * 0.085);
    ctx.strokeStyle = spec.accentColor;
    ctx.lineWidth = Math.max(3, Math.round(pw * 0.0045));
    ctx.strokeRect(px + pad, py + pad, pw - pad * 2, ph - pad * 2);

    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = Math.max(1.5, Math.round(pw * 0.002));
    ctx.strokeRect(px + pad + 12, py + pad + 12, pw - (pad + 12) * 2, ph - (pad + 12) * 2);

    const fontFamily =
      spec.fontStyle === 'serif'
        ? 'Georgia, serif'
        : spec.fontStyle === 'script'
          ? 'Georgia, italic, serif'
          : 'Inter, system-ui, sans-serif';

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (panelType === 'front') {
      // Optional uploaded photo in medallion
      if (spec.photoDataUrl) {
        const img = await new Promise<HTMLImageElement | null>((resolve) => {
          const el = new Image();
          el.crossOrigin = 'anonymous';
          el.onload = () => resolve(el);
          el.onerror = () => resolve(null);
          el.src = spec.photoDataUrl!;
        });
        if (img) {
          const r = Math.min(pw, ph) * 0.16;
          const cx = px + pw / 2;
          const cy = py + ph * 0.28;
          ctx.save();
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.closePath();
          ctx.clip();
          const sc = Math.max((r * 2) / img.naturalWidth, (r * 2) / img.naturalHeight);
          ctx.drawImage(img, cx - (img.naturalWidth * sc) / 2, cy - (img.naturalHeight * sc) / 2, img.naturalWidth * sc, img.naturalHeight * sc);
          ctx.restore();
          ctx.strokeStyle = spec.accentColor;
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(cx, cy, r + 3, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      const topOffset = spec.photoDataUrl ? 0.52 : 0.36;
      if (spec.yearLabel) {
        ctx.fillStyle = spec.accentColor;
        ctx.font = `600 ${Math.round(pw * 0.042)}px Inter, sans-serif`;
        ctx.fillText(spec.yearLabel.toUpperCase(), px + pw / 2, py + ph * (topOffset - 0.08));
      }

      ctx.fillStyle = spec.textColor;
      ctx.font = `700 ${Math.round(pw * 0.088)}px ${fontFamily}`;
      ctx.fillText(spec.title || 'Agenda Personalizada', px + pw / 2, py + ph * topOffset);

      if (spec.subtitle) {
        ctx.fillStyle = spec.textColor;
        ctx.globalAlpha = 0.82;
        ctx.font = `400 ${Math.round(pw * 0.038)}px Inter, sans-serif`;
        ctx.fillText(spec.subtitle, px + pw / 2, py + ph * (topOffset + 0.08));
        ctx.globalAlpha = 1;
      }

      if (spec.personName) {
        // Boutique nameplate pill
        const plateW = pw * 0.56;
        const plateH = ph * 0.085;
        const plateX = px + (pw - plateW) / 2;
        const plateY = py + ph * 0.67;
        ctx.fillStyle = 'rgba(255,255,255,0.88)';
        ctx.beginPath();
        ctx.roundRect(plateX, plateY, plateW, plateH, 16);
        ctx.fill();
        ctx.strokeStyle = spec.accentColor;
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.fillStyle = '#39343D';
        ctx.font = `600 ${Math.round(pw * 0.052)}px ${fontFamily}`;
        ctx.fillText(spec.personName, px + pw / 2, plateY + plateH / 2);
      }

      if (spec.phrase) {
        ctx.fillStyle = spec.textColor;
        ctx.globalAlpha = 0.85;
        ctx.font = `italic ${Math.round(pw * 0.032)}px Georgia, serif`;
        ctx.fillText(spec.phrase.slice(0, 56), px + pw / 2, py + ph * 0.83);
        ctx.globalAlpha = 1;
      }
    } else {
      // Back cover: minimalist phrase + boutique LA'BELLE seal
      ctx.fillStyle = spec.textColor;
      ctx.font = `italic ${Math.round(pw * 0.044)}px Georgia, serif`;
      ctx.fillText(spec.backPhrase || 'Feito à mão com carinho.', px + pw / 2, py + ph * 0.48);

      if (spec.showBrandSeal) {
        ctx.fillStyle = spec.accentColor;
        ctx.font = `600 ${Math.round(pw * 0.034)}px Georgia, serif`;
        ctx.fillText('LA’BELLE', px + pw / 2, py + ph * 0.82);
        ctx.fillStyle = spec.textColor;
        ctx.globalAlpha = 0.72;
        ctx.font = `400 ${Math.round(pw * 0.024)}px Inter, sans-serif`;
        ctx.fillText('Arte & Personalizados', px + pw / 2, py + ph * 0.86);
        ctx.globalAlpha = 1;
      }
    }
  };

  if (face === 'front') {
    await drawPanel(0, 0, w, h, 'front');
  } else if (face === 'back') {
    await drawPanel(0, 0, w, h, 'back');
  } else {
    // Open cover: [Bleed] [Back] [Spine] [Front] [Bleed]
    const pxPerMm = w / openDims.totalWidthMm;
    const bleedPx = openDims.bleedMm * pxPerMm;
    const panelW = openDims.frontWidthMm * pxPerMm;
    const spineW = openDims.spineWidthMm * pxPerMm;
    const panelH = openDims.heightMm * pxPerMm;

    await drawPanel(bleedPx, bleedPx, panelW, panelH, 'back');
    await drawPanel(bleedPx + panelW + spineW, bleedPx, panelW, panelH, 'front');

    // Spine center band + vertical title
    const spineX = bleedPx + panelW;
    ctx.fillStyle = 'rgba(57, 52, 61, 0.12)';
    ctx.fillRect(spineX, 0, spineW, h);
    ctx.save();
    ctx.translate(spineX + spineW / 2, h / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = spec.textColor;
    ctx.font = `600 ${Math.max(14, Math.round(spineW * 0.42))}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(spec.spineText || `${spec.title} · ${spec.yearLabel}`, 0, 0);
    ctx.restore();
  }

  return canvas.toDataURL('image/png');
}

export async function exportOpenCoverPdf(
  spec: CoverDesignSpec,
  product: MockupProductSpec
): Promise<string> {
  const dims = computeOpenCoverDimensions({
    coverWidthMm: product.widthMm,
    coverHeightMm: product.heightMm,
    bleedMm: product.bleedMm,
    pageCount: spec.pageCountForSpine,
    paperGsm: spec.paperGsm,
    bindingType: spec.bindingType,
  });

  const dataUrl = await renderCoverCanvasDataUrl(spec, 'open', product);
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: [dims.totalWidthMm, dims.totalHeightMm],
    compress: true,
  });

  doc.addImage(dataUrl, 'PNG', 0, 0, dims.totalWidthMm, dims.totalHeightMm);
  drawCropMarks(doc, dims.totalWidthMm, dims.totalHeightMm, dims.bleedMm);

  // Spine fold dashed guide marks on bleed area
  const spineStartX = dims.bleedMm + dims.backWidthMm;
  const spineEndX = spineStartX + dims.spineWidthMm;
  doc.setDrawColor(152, 116, 184);
  doc.setLineWidth(0.25);
  doc.line(spineStartX, 1, spineStartX, dims.bleedMm - 1);
  doc.line(spineEndX, 1, spineEndX, dims.bleedMm - 1);
  doc.line(spineStartX, dims.totalHeightMm - dims.bleedMm + 1, spineStartX, dims.totalHeightMm - 1);
  doc.line(spineEndX, dims.totalHeightMm - dims.bleedMm + 1, spineEndX, dims.totalHeightMm - 1);

  const fileName = `labelle-capa-aberta-${product.id}-${dims.totalWidthMm}x${dims.totalHeightMm}mm.pdf`;
  doc.save(fileName);
  return fileName;
}

export function exportNotebookPdf(
  config: NotebookProjectConfig,
  isHealthEditorial = false
): { fileName: string; totalPages: number } {
  const w = config.widthMm;
  const h = config.heightMm;
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [w, h],
    compress: true,
  });

  const [tr, tg, tb] = hexToRgb(config.themeColor);
  let pageCount = 0;

  const startNewPage = () => {
    pageCount++;
    if (pageCount > 1) doc.addPage([w, h], 'portrait');
    const isFront = pageCount % 2 === 1;
    const leftM = isFront ? 15 : 10;
    const rightM = isFront ? 10 : 15;
    return { leftM, rightM, contentW: w - leftM - rightM, isFront };
  };

  // Cover page / Folha de Rosto
  {
    const { leftM, contentW } = startNewPage();
    doc.setFillColor(245, 239, 249);
    doc.roundedRect(leftM, 12, contentW, h - 24, 4, 4, 'F');
    doc.setDrawColor(216, 194, 160);
    doc.setLineWidth(0.5);
    doc.roundedRect(leftM + 4, 16, contentW - 8, h - 32, 3, 3, 'S');
    doc.setTextColor(tr, tg, tb);
    doc.setFont('times', 'bold');
    doc.setFontSize(18);
    doc.text(config.title, leftM + contentW / 2, 62, { align: 'center', maxWidth: contentW - 14 });
    doc.setTextColor(57, 52, 61);
    doc.setFont('times', 'bold');
    doc.setFontSize(22);
    doc.text(config.childOrOwnerName || 'Personalizado', leftM + contentW / 2, 92, { align: 'center' });
    doc.setTextColor(129, 122, 134);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.text(config.subtitle, leftM + contentW / 2, 108, { align: 'center', maxWidth: contentW - 16 });
    doc.setFontSize(8);
    doc.text('LA’BELLE Arte & Personalizados', leftM + contentW / 2, h - 24, { align: 'center' });
    if (isHealthEditorial) {
      doc.setFontSize(6.5);
      doc.text(
        'Modelo editorial personalizado para organização familiar. Não substitui documentos clínicos oficiais.',
        leftM + contentW / 2,
        h - 19,
        { align: 'center', maxWidth: contentW - 12 }
      );
    }
  }

  // Enabled modular sections
  for (const sec of config.sections.filter((s) => s.enabled)) {
    for (let i = 0; i < Math.max(1, sec.pages); i++) {
      const { leftM, rightM, contentW, isFront } = startNewPage();
      // Header bar
      doc.setFillColor(245, 239, 249);
      doc.roundedRect(leftM, 10, contentW, 13, 2, 2, 'F');
      doc.setTextColor(tr, tg, tb);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.text(`${sec.title}${sec.pages > 1 ? ` · ${i + 1}/${sec.pages}` : ''}`, leftM + 3, 15.8);
      doc.setTextColor(129, 122, 134);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.2);
      doc.text(sec.subtitle.slice(0, 64), leftM + 3, 20.5);

      const y0 = 28;
      const bodyH = h - 42;
      doc.setDrawColor(225, 217, 234);
      doc.setLineWidth(0.22);

      if (sec.kind === 'dados') {
        const labels =
          config.modelId.includes('bebe') || config.modelId.includes('saude')
            ? ['Nome:', 'Data de Nascimento:', 'Horário / Local:', 'Peso / Comprimento:', 'Tipo Sanguíneo:', 'Responsáveis:', 'Telefone de Contato:', 'Pediatra / Clínica:']
            : ['Nome:', 'Instituição / Turma:', 'Responsável:', 'Telefone / WhatsApp:', 'Alergias / Cuidados:', 'Observações:'];
        let ly = y0 + 5;
        doc.setFontSize(8.5);
        for (const lbl of labels) {
          doc.setTextColor(57, 52, 61);
          doc.text(lbl, leftM + 2, ly);
          doc.line(leftM + 2, ly + 5, leftM + contentW - 2, ly + 5);
          ly += 15;
        }
      } else if (sec.kind === 'consultas' || sec.kind === 'vacinas-lembrete' || sec.kind === 'crescimento') {
        const headers =
          sec.kind === 'vacinas-lembrete'
            ? ['Data', 'Vacina / Dose (Anotação)', 'Local / Próxima']
            : sec.kind === 'crescimento'
              ? ['Idade / Data', 'Peso', 'Altura / Notas']
              : ['Data', 'Especialista / Motivo', 'Orientações'];
        doc.setFillColor(233, 221, 242);
        doc.rect(leftM, y0, contentW, 7, 'F');
        doc.setTextColor(57, 52, 61);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.text(headers[0], leftM + 2, y0 + 4.8);
        doc.text(headers[1], leftM + contentW * 0.24 + 2, y0 + 4.8);
        doc.text(headers[2], leftM + contentW * 0.65 + 2, y0 + 4.8);
        for (let ry = y0 + 7; ry < y0 + bodyH; ry += 9) {
          doc.line(leftM, ry, leftM + contentW, ry);
        }
        doc.line(leftM + contentW * 0.24, y0, leftM + contentW * 0.24, y0 + bodyH);
        doc.line(leftM + contentW * 0.65, y0, leftM + contentW * 0.65, y0 + bodyH);
      } else if (sec.kind === 'fotos') {
        doc.setDrawColor(216, 194, 160);
        doc.roundedRect(leftM + 6, y0 + 4, contentW - 12, bodyH * 0.56, 3, 3, 'S');
        doc.setFontSize(8);
        doc.setTextColor(129, 122, 134);
        doc.text('Espaço para foto especial', leftM + contentW / 2, y0 + 4 + bodyH * 0.28, {
          align: 'center',
        });
        doc.setDrawColor(225, 217, 234);
        for (let ly = y0 + bodyH * 0.66; ly < y0 + bodyH; ly += 8) {
          doc.line(leftM + 4, ly, leftM + contentW - 4, ly);
        }
      } else {
        // rotina, recados, memorias, pautada, contatos
        for (let ly = y0 + 7; ly < y0 + bodyH; ly += 7.5) {
          doc.line(leftM + 2, ly, leftM + contentW - 2, ly);
        }
      }

      if (config.includePageNumbers) {
        doc.setFontSize(7.2);
        doc.setTextColor(129, 122, 134);
        doc.text(String(pageCount), isFront ? w - rightM : leftM, h - 6, {
          align: isFront ? 'right' : 'left',
        });
      }
      if (isHealthEditorial) {
        doc.setFontSize(5.8);
        doc.setTextColor(150, 144, 156);
        doc.text('Uso pessoal de organização familiar · LA’BELLE', leftM + contentW / 2, h - 6, {
          align: 'center',
        });
      }
    }
  }

  // Extra notes pages
  for (let n = 0; n < Math.max(0, config.extraNotesPages); n++) {
    const { leftM, rightM, contentW, isFront } = startNewPage();
    doc.setTextColor(tr, tg, tb);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text('Anotações Extras', leftM + 2, 16);
    doc.setDrawColor(225, 217, 234);
    for (let ly = 24; ly < h - 14; ly += 7.5) {
      doc.line(leftM + 2, ly, leftM + contentW - 2, ly);
    }
    if (config.includePageNumbers) {
      doc.setFontSize(7.2);
      doc.setTextColor(129, 122, 134);
      doc.text(String(pageCount), isFront ? w - rightM : leftM, h - 6, {
        align: isFront ? 'right' : 'left',
      });
    }
  }

  const slug = (config.title || 'caderneta-labelle')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  const fileName = `${slug}-${config.formatId}.pdf`;
  doc.save(fileName);
  return { fileName, totalPages: pageCount };
}

/**
 * Exports exact-dimensioned production file (PNG / JPG / PDF / SVG cut guide)
 * with optional sublimation horizontal mirroring and crop marks.
 */
export async function exportProductionAsset(params: {
  artworkDataUrl: string;
  product: MockupProductSpec;
  format: 'png' | 'jpg' | 'pdf' | 'svg';
  dpi: number;
  bleedMm: number;
  mirrorHorizontal: boolean;
  includeCutMarks: boolean;
}): Promise<string> {
  const { artworkDataUrl, product, format, dpi, bleedMm, mirrorHorizontal, includeCutMarks } = params;
  const totalWmm = product.widthMm + bleedMm * 2;
  const totalHmm = product.heightMm + bleedMm * 2;

  if (format === 'svg') {
    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${totalWmm}mm" height="${totalHmm}mm" viewBox="0 0 ${totalWmm} ${totalHmm}">
  <title>Gabarito de Corte LA'BELLE - ${product.name}</title>
  <rect x="0" y="0" width="${totalWmm}" height="${totalHmm}" fill="#FFFFFF" stroke="#9874B8" stroke-width="0.3" stroke-dasharray="2 2"/>
  <rect x="${bleedMm}" y="${bleedMm}" width="${product.widthMm}" height="${product.heightMm}" fill="none" stroke="#E11D48" stroke-width="0.35"/>
  <rect x="${bleedMm + product.safeMarginMm}" y="${bleedMm + product.safeMarginMm}" width="${Math.max(5, product.widthMm - product.safeMarginMm * 2)}" height="${Math.max(5, product.heightMm - product.safeMarginMm * 2)}" fill="none" stroke="#0EA5E9" stroke-width="0.25" stroke-dasharray="1.5 1.5"/>
  <text x="${totalWmm / 2}" y="${totalHmm / 2}" text-anchor="middle" font-family="sans-serif" font-size="4" fill="#39343D">${product.name} (${product.widthMm}x${product.heightMm}mm · Sangria ${bleedMm}mm)</text>
</svg>`;
    const blob = new Blob([svg], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `labelle-gabarito-corte-${product.id}.svg`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return a.download;
  }

  // Render exact-ratio production canvas (clamped to browser safe limit 4096px max side)
  const rawW = mmToPixels(totalWmm, dpi);
  const rawH = mmToPixels(totalHmm, dpi);
  const scaleDown = Math.min(1, 3600 / Math.max(rawW, rawH));
  const cw = Math.max(400, Math.round(rawW * scaleDown));
  const ch = Math.max(400, Math.round(rawH * scaleDown));

  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, cw, ch);

  const img = await new Promise<HTMLImageElement | null>((resolve) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = () => resolve(null);
    el.src = artworkDataUrl;
  });

  if (img) {
    ctx.save();
    if (mirrorHorizontal) {
      ctx.translate(cw, 0);
      ctx.scale(-1, 1);
    }
    const sc = Math.max(cw / img.naturalWidth, ch / img.naturalHeight);
    const dw = img.naturalWidth * sc;
    const dh = img.naturalHeight * sc;
    ctx.drawImage(img, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
    ctx.restore();
  }

  if (format === 'pdf') {
    const doc = new jsPDF({
      orientation: totalWmm >= totalHmm ? 'landscape' : 'portrait',
      unit: 'mm',
      format: [totalWmm, totalHmm],
      compress: true,
    });
    doc.addImage(canvas.toDataURL('image/jpeg', 0.96), 'JPEG', 0, 0, totalWmm, totalHmm);
    if (includeCutMarks) drawCropMarks(doc, totalWmm, totalHmm, bleedMm);
    const fileName = `labelle-producao-${product.id}${mirrorHorizontal ? '-espelhado' : ''}-${dpi}dpi.pdf`;
    doc.save(fileName);
    return fileName;
  }

  const mime = format === 'jpg' ? 'image/jpeg' : 'image/png';
  const a = document.createElement('a');
  a.href = canvas.toDataURL(mime, 0.96);
  a.download = `labelle-producao-${product.id}${mirrorHorizontal ? '-espelhado' : ''}-${dpi}dpi.${format}`;
  a.click();
  return a.download;
}
