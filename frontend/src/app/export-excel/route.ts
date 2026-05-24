import { NextRequest, NextResponse } from "next/server";
import ExcelJS from "exceljs";
import sharp from "sharp";

const FONT = "Noto Naskh Arabic, Arial, sans-serif";

const STATUS_LABELS: Record<string, string> = {
  pending:   'قيد التحقق',
  verified:  'مفعّل',
  waiting:   'انتظار',
  review:    'مراجعة',
  interview: 'مقابلة',
  accepted:  'مقبول',
  rejected:  'مرفوض',
};

const STATUS_COLORS: Record<string, string> = {
  pending:   '#94a3b8',
  verified:  '#3b82f6',
  waiting:   '#f59e0b',
  review:    '#8b5cf6',
  interview: '#6366f1',
  accepted:  '#10b981',
  rejected:  '#ef4444',
};

const STATUS_BG: Record<string, string> = {
  accepted:  'FFD1FAE5',
  rejected:  'FFFEE2E2',
  interview: 'FFE0E7FF',
  waiting:   'FFFEF3C7',
  review:    'FFF3E8FF',
};

function toDateStr(iso: string) { return iso ? iso.slice(0, 10) : ''; }

// ─── SVG chart generators ─────────────────────────────────────────────────────

function barChartSVG(days: string[], counts: number[]): string {
  const W = 580, H = 320;
  const pad = { top: 50, right: 30, bottom: 70, left: 45 };
  const cW = W - pad.left - pad.right;
  const cH = H - pad.top - pad.bottom;
  const n = Math.max(days.length, 1);
  const maxVal = Math.max(...counts, 1);
  const step = cW / n;
  const bw = Math.min(48, step * 0.55);

  // Grid lines + Y labels
  let grid = `<line x1="${pad.left}" y1="${pad.top}" x2="${pad.left}" y2="${pad.top + cH}" stroke="#E5E7EB" stroke-width="1.5"/>`;
  for (let i = 0; i <= 4; i++) {
    const y = pad.top + (cH / 4) * i;
    const v = Math.round(maxVal - (maxVal / 4) * i);
    grid += `<line x1="${pad.left}" y1="${y.toFixed(1)}" x2="${W - pad.right}" y2="${y.toFixed(1)}" stroke="${i === 4 ? '#9CA3AF' : '#F3F4F6'}" stroke-width="${i === 4 ? 1.5 : 1}"/>`;
    grid += `<text x="${(pad.left - 6).toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="10" fill="#9CA3AF" font-family="${FONT}">${v}</text>`;
  }

  // Bars
  let bars = '';
  days.forEach((d, i) => {
    const cnt = counts[i];
    const bh = Math.max(2, (cnt / maxVal) * cH);
    const x = pad.left + i * step + (step - bw) / 2;
    const y = pad.top + cH - bh;
    // Gradient-like: darker bottom
    bars += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" fill="#059669" rx="4" opacity="0.92"/>`;
    bars += `<rect x="${x.toFixed(1)}" y="${(y + bh * 0.7).toFixed(1)}" width="${bw.toFixed(1)}" height="${(bh * 0.3).toFixed(1)}" fill="#047857" rx="0" opacity="0.4"/>`;
    // Value label above bar
    if (cnt > 0)
      bars += `<text x="${(x + bw / 2).toFixed(1)}" y="${(y - 5).toFixed(1)}" text-anchor="middle" font-size="11" fill="#047857" font-weight="bold" font-family="${FONT}">${cnt}</text>`;
    // X-axis date label (MM-DD)
    const lbl = d.length >= 10 ? d.slice(5) : d;
    bars += `<text x="${(x + bw / 2).toFixed(1)}" y="${(pad.top + cH + 18).toFixed(1)}" text-anchor="middle" font-size="10" fill="#6B7280" font-family="${FONT}">${lbl}</text>`;
  });

  // Title
  const title = `<text x="${(W / 2).toFixed(1)}" y="30" text-anchor="middle" font-size="14" font-weight="bold" fill="#047857" font-family="${FONT}">توزيع المترشحين حسب يوم المقابلة</text>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <rect width="${W}" height="${H}" fill="white"/>
  ${grid}${bars}${title}
  </svg>`;
}

function pieChartSVG(data: { status: string; count: number }[]): string {
  const W = 500, H = 320;
  const cx = 155, cy = 160, r = 120;
  const total = data.reduce((s, d) => s + d.count, 0) || 1;

  let startAngle = -Math.PI / 2;
  let slices = '';
  const legends: string[] = [];

  data.filter(d => d.count > 0).forEach((d, i) => {
    const angle = (d.count / total) * 2 * Math.PI;
    const end = startAngle + angle;
    const x1 = cx + r * Math.cos(startAngle);
    const y1 = cy + r * Math.sin(startAngle);
    const x2 = cx + r * Math.cos(end);
    const y2 = cy + r * Math.sin(end);
    const large = angle > Math.PI ? 1 : 0;
    const color = STATUS_COLORS[d.status] || '#94a3b8';
    slices += `<path d="M${cx},${cy} L${x1.toFixed(2)},${y1.toFixed(2)} A${r},${r} 0 ${large},1 ${x2.toFixed(2)},${y2.toFixed(2)} Z" fill="${color}" stroke="white" stroke-width="2"/>`;

    const pct = Math.round((d.count / total) * 100);
    if (pct >= 5) {
      const mid = startAngle + angle / 2;
      const lx = cx + r * 0.62 * Math.cos(mid);
      const ly = cy + r * 0.62 * Math.sin(mid);
      slices += `<text x="${lx.toFixed(2)}" y="${(ly + 4).toFixed(2)}" text-anchor="middle" font-size="11" fill="white" font-weight="bold" font-family="${FONT}">${pct}%</text>`;
    }
    startAngle = end;

    // Legend entry
    const lry = 55 + i * 30;
    const label = STATUS_LABELS[d.status] || d.status;
    legends.push(
      `<rect x="320" y="${lry - 10}" width="14" height="14" fill="${color}" rx="3"/>` +
      `<text x="342" y="${lry + 2}" font-size="12" fill="#374151" font-family="${FONT}">${label}: ${d.count}</text>`
    );
  });

  const title = `<text x="${(W / 2).toFixed(1)}" y="28" text-anchor="middle" font-size="14" font-weight="bold" fill="#047857" font-family="${FONT}">توزيع المترشحين حسب الحالة</text>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <rect width="${W}" height="${H}" fill="white"/>
  ${title}${slices}${legends.join('')}
  </svg>`;
}

async function svgToPng(svg: string): Promise<Buffer> {
  return sharp(Buffer.from(svg)).png({ quality: 95 }).toBuffer();
}

// ─── Sheet builder ────────────────────────────────────────────────────────────

function buildSheet(ws: ExcelJS.Worksheet, rows: any[], dateLabel: string, programName: string) {
  ws.mergeCells('A1:J1');
  const t = ws.getCell('A1');
  t.value = `قائمة المقابلات — ${dateLabel}`;
  t.font  = { bold: true, size: 14, color: { argb: 'FFFFFFFF' }, name: 'Arial' };
  t.fill  = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF047857' } };
  t.alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getRow(1).height = 32;

  ws.mergeCells('A2:J2');
  const s = ws.getCell('A2');
  s.value = `${programName}  •  عدد المترشحين: ${rows.length}`;
  s.font  = { bold: true, size: 10, color: { argb: 'FF065F46' }, name: 'Arial' };
  s.fill  = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD1FAE5' } };
  s.alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getRow(2).height = 22;

  const headers = ['#', 'الاسم الكامل', 'البريد الإلكتروني', 'الهاتف', 'البرنامج', 'الحالة', 'وقت المقابلة', 'رمز المترشح', 'ملاحظات', 'تاريخ الميلاد'];
  const hRow = ws.addRow(headers);
  hRow.height = 22;
  hRow.eachCell(cell => {
    cell.font      = { bold: true, size: 10, color: { argb: 'FFFFFFFF' }, name: 'Arial' };
    cell.fill      = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF059669' } };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    cell.border    = { top: { style: 'thin', color: { argb: 'FF047857' } }, bottom: { style: 'thin', color: { argb: 'FF047857' } }, left: { style: 'thin', color: { argb: 'FF047857' } }, right: { style: 'thin', color: { argb: 'FF047857' } } };
  });

  rows.forEach((row, i) => {
    const time = row.interview_date
      ? new Date(row.interview_date).toLocaleString('ar', { hour: '2-digit', minute: '2-digit' })
      : '—';
    const dr = ws.addRow([
      i + 1, row.full_name || '', row.email || '', row.phone || '',
      row.program_name || '', STATUS_LABELS[row.status] || row.status,
      time, row.candidate_code || '', row.notes || '', row.birth_date || '',
    ]);
    dr.height = 20;
    dr.eachCell((cell, col) => {
      cell.fill      = { type: 'pattern', pattern: 'solid', fgColor: { argb: i % 2 === 0 ? 'FFF0FDF4' : 'FFFFFFFF' } };
      cell.font      = { size: 10, name: 'Arial' };
      cell.alignment = { horizontal: col === 1 ? 'center' : 'right', vertical: 'middle' };
      cell.border    = { top: { style: 'hair', color: { argb: 'FFD1FAE5' } }, bottom: { style: 'hair', color: { argb: 'FFD1FAE5' } }, left: { style: 'hair', color: { argb: 'FFD1FAE5' } }, right: { style: 'hair', color: { argb: 'FFD1FAE5' } } };
      if (col === 6) {
        const bg = STATUS_BG[row.status];
        if (bg) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
      }
    });
  });

  [5, 28, 30, 15, 22, 12, 16, 16, 26, 14].forEach((w, i) => { ws.getColumn(i + 1).width = w; });
  ws.views = [{ rightToLeft: true, state: 'frozen', ySplit: 3 }];
}

// ─── Route handler ────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  try {
    const { students, programName } = await req.json();

    const wb = new ExcelJS.Workbook();
    wb.creator  = 'المركز الثقافي الإسلامي';
    wb.created  = new Date();
    wb.modified = new Date();

    // Group by day
    const dayMap: Record<string, any[]> = {};
    const noDate: any[] = [];
    (students as any[]).forEach(s => {
      if (s.interview_date) {
        const d = toDateStr(s.interview_date);
        if (!dayMap[d]) dayMap[d] = [];
        dayMap[d].push(s);
      } else {
        noDate.push(s);
      }
    });
    const days = Object.keys(dayMap).sort();

    // Status distribution
    const statusCounts: Record<string, number> = {};
    (students as any[]).forEach(s => { statusCounts[s.status] = (statusCounts[s.status] || 0) + 1; });
    const statusData = Object.entries(statusCounts).map(([k, v]) => ({ status: k, count: v }));

    // ── Generate chart images
    const barPng = await svgToPng(barChartSVG(days, days.map(d => dayMap[d].length)));
    const piePng = await svgToPng(pieChartSVG(statusData));
    const barImgId = wb.addImage({ buffer: barPng, extension: 'png' });
    const pieImgId = wb.addImage({ buffer: piePng, extension: 'png' });

    // ── Summary sheet
    const summary = wb.addWorksheet('ملخص', { views: [{ rightToLeft: true }] });

    // Title
    summary.mergeCells('A1:F1');
    const st = summary.getCell('A1');
    st.value = 'ملخص جدول المقابلات';
    st.font  = { bold: true, size: 15, color: { argb: 'FFFFFFFF' }, name: 'Arial' };
    st.fill  = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF047857' } };
    st.alignment = { horizontal: 'center', vertical: 'middle' };
    summary.getRow(1).height = 35;

    // Sub-title
    summary.mergeCells('A2:F2');
    const sub = summary.getCell('A2');
    sub.value = `${programName || 'جميع البرامج'}  •  إجمالي: ${students.length} مترشح`;
    sub.font  = { bold: true, size: 11, color: { argb: 'FF065F46' }, name: 'Arial' };
    sub.fill  = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD1FAE5' } };
    sub.alignment = { horizontal: 'center', vertical: 'middle' };
    summary.getRow(2).height = 24;

    // Data table header
    const th = summary.addRow(['اليوم', 'التاريخ', 'عدد المترشحين', 'مقابلة', 'مقبول', 'مرفوض']);
    th.height = 22;
    th.eachCell(c => {
      c.font  = { bold: true, color: { argb: 'FFFFFFFF' }, name: 'Arial', size: 11 };
      c.fill  = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF059669' } };
      c.alignment = { horizontal: 'center', vertical: 'middle' };
      c.border = { bottom: { style: 'thin', color: { argb: 'FF047857' } } };
    });

    // Data rows
    days.forEach((day, i) => {
      const arr = dayMap[day];
      const label = new Date(day).toLocaleDateString('ar', { weekday: 'long' });
      const r = summary.addRow([
        label, day, arr.length,
        arr.filter(s => s.status === 'interview').length,
        arr.filter(s => s.status === 'accepted').length,
        arr.filter(s => s.status === 'rejected').length,
      ]);
      r.height = 22;
      r.eachCell((c, col) => {
        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: i % 2 === 0 ? 'FFF0FDF4' : 'FFFFFFFF' } };
        c.font = { name: 'Arial', size: 11 };
        c.alignment = { horizontal: 'center', vertical: 'middle' };
        if (col === 5) c.font = { name: 'Arial', size: 11, color: { argb: 'FF059669' }, bold: true };
        if (col === 6) c.font = { name: 'Arial', size: 11, color: { argb: 'FFDC2626' }, bold: true };
      });
    });
    if (noDate.length > 0) {
      const r = summary.addRow([
        '—', 'بدون موعد', noDate.length, 0,
        noDate.filter(s => s.status === 'accepted').length,
        noDate.filter(s => s.status === 'rejected').length,
      ]);
      r.eachCell(c => { c.alignment = { horizontal: 'center', vertical: 'middle' }; c.font = { name: 'Arial', size: 11 }; });
    }

    // Column widths for summary data table
    [20, 16, 16, 12, 12, 12].forEach((w, i) => { summary.getColumn(i + 1).width = w; });

    // ── Embed bar chart (below data table, left)
    const dataRows = days.length + (noDate.length > 0 ? 1 : 0);
    const chartStartRow = dataRows + 5; // leave 2 blank rows

    // Bar chart section title
    const bcTitle = summary.getRow(chartStartRow);
    summary.mergeCells(`A${chartStartRow}:F${chartStartRow}`);
    const bcCell = summary.getCell(`A${chartStartRow}`);
    bcCell.value = 'المخطط البياني — توزيع المقابلات حسب اليوم';
    bcCell.font  = { bold: true, size: 12, color: { argb: 'FF047857' }, name: 'Arial' };
    bcCell.alignment = { horizontal: 'center' };
    bcTitle.height = 24;

    // Pie chart section title (to the right)
    summary.mergeCells(`H${chartStartRow}:M${chartStartRow}`);
    const pcCell = summary.getCell(`H${chartStartRow}`);
    pcCell.value = 'توزيع الحالات';
    pcCell.font  = { bold: true, size: 12, color: { argb: 'FF047857' }, name: 'Arial' };
    pcCell.alignment = { horizontal: 'center' };

    // Add charts as images
    summary.addImage(barImgId, {
      tl: { col: 0, row: chartStartRow },
      ext: { width: 580, height: 320 },
    });
    summary.addImage(pieImgId, {
      tl: { col: 7, row: chartStartRow },
      ext: { width: 500, height: 320 },
    });

    // Add enough rows for charts
    for (let i = 0; i < 18; i++) summary.addRow([]);

    summary.views = [{ rightToLeft: true }];

    // ── Per-day sheets
    days.forEach(day => {
      const label = new Date(day).toLocaleDateString('ar', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
      const ws = wb.addWorksheet(day, { views: [{ rightToLeft: true }] });
      buildSheet(ws, dayMap[day], label, programName || 'جميع البرامج');
    });
    if (noDate.length > 0) {
      const ws = wb.addWorksheet('بدون موعد', { views: [{ rightToLeft: true }] });
      buildSheet(ws, noDate, 'بدون موعد مقابلة', programName || 'جميع البرامج');
    }


    const buf = await wb.xlsx.writeBuffer();
    const filename = `مقابلات_${(programName || 'الكل').replace(/\s/g, '_')}_${new Date().toISOString().slice(0, 10)}.xlsx`;

    return new NextResponse(buf as ArrayBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`,
      },
    });
  } catch (e: any) {
    console.error('Excel export error:', e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
