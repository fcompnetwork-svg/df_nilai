import jsPDF from 'jspdf';
import autoTable, { RowInput } from 'jspdf-autotable';
import { AppState } from '../types';
import {
  averageNumbers,
  calcAttendanceSummary,
  calcFormatifColAvg,
  calcNilaiRapor,
  calcSumatifNS,
  formatScore,
} from './calculations';

function drawStandardHeader(
  doc: jsPDF,
  title: string,
  state: AppState,
  pageWidth: number
) {
  const { metadata } = state;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(title, pageWidth / 2, 13, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  const leftX = 12;
  const rightLabelX = pageWidth - 68;
  const rightValX = pageWidth - 44;

  doc.text('Nama Sekolah', leftX, 20);
  doc.text(`: ${metadata.schoolName}`, leftX + 26, 20);
  doc.text('Kelas', leftX, 24.5);
  doc.text(`: ${metadata.className}`, leftX + 26, 24.5);

  doc.text('Semester', rightLabelX, 20);
  doc.text(`: ${metadata.semester}`, rightValX, 20);
  doc.text('Tahun Ajaran', rightLabelX, 24.5);
  doc.text(`: ${metadata.academicYear}`, rightValX, 24.5);
}

function drawSignatureFooter(doc: jsPDF, state: AppState, startY: number) {
  const { metadata } = state;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  let y = startY + 6;
  if (y + 28 > pageHeight - 6) {
    doc.addPage();
    y = 16;
  }

  const leftX = 24;
  const rightX = pageWidth - 72;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text('MENGETAHUI', leftX, y);
  doc.text(`Kepala ${metadata.schoolName}`, leftX, y + 4.5);

  doc.text(
    `${metadata.city}, ${metadata.signDate || ''}`.trim(),
    rightX,
    y
  );
  doc.text('Guru Mata Pelajaran', rightX, y + 4.5);

  const nameY = y + 20;
  doc.setFont('helvetica', 'bold');
  doc.text(metadata.principalName, leftX, nameY);
  doc.text(metadata.teacherName, rightX, nameY);

  // Underline names
  const pWidth = doc.getTextWidth(metadata.principalName);
  const tWidth = doc.getTextWidth(metadata.teacherName);
  doc.setLineWidth(0.25);
  doc.line(leftX, nameY + 0.8, leftX + pWidth, nameY + 0.8);
  doc.line(rightX, nameY + 0.8, rightX + tWidth, nameY + 0.8);

  doc.setFont('helvetica', 'normal');
  doc.text(`NIP ${metadata.principalNip}`, leftX, nameY + 4.2);
  doc.text(`NIP ${metadata.teacherNip}`, rightX, nameY + 4.2);
}

export const FORMATIF_LM_GROUPS = [
  { id: 1, label: 'LM 1', tpIndices: [0, 1, 2, 3] },
  { id: 2, label: 'LM 2', tpIndices: [4, 5, 6] },
  { id: 3, label: 'LM 3', tpIndices: [7, 8, 9] },
  { id: 4, label: 'LM 4', tpIndices: [10, 11, 12, 13] },
  { id: 5, label: 'LM 5', tpIndices: [14, 15, 16] },
  { id: 6, label: 'LM 6', tpIndices: [17, 18, 19] },
];

export function downloadFormatifPdf(
  state: AppState,
  showLmRow = true
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const { metadata, students, formatif } = state;

  const allTpIndices = Array.from({ length: 20 }, (_, i) => i);

  drawStandardHeader(doc, 'DAFTAR NILAI ASESMEN FORMATIF', state, pageWidth);

  const rowSpan = showLmRow ? 3 : 2;
  const head: RowInput[] = [
    [
      { content: 'No', rowSpan, styles: { halign: 'center', valign: 'middle' } },
      { content: 'NAMA SISWA', rowSpan, styles: { halign: 'center', valign: 'middle' } },
      {
        content: `ASESMEN FORMATIF — ${metadata.subjectName.toUpperCase()}`,
        colSpan: 20,
        styles: { halign: 'center' },
      },
      {
        content: 'Rata-rata\nSiswa',
        rowSpan,
        styles: { halign: 'center', valign: 'middle' },
      },
    ],
    ...(showLmRow
      ? [
          FORMATIF_LM_GROUPS.map((g) => ({
            content: g.label,
            colSpan: g.tpIndices.length,
            styles: { halign: 'center' as const },
          })),
        ]
      : []),
    allTpIndices.map((tpIdx) => ({
      content: `TP ${tpIdx + 1}`,
      styles: { halign: 'center' as const },
    })),
  ];

  const body: RowInput[] = students.map((st, idx) => {
    const scores = allTpIndices.map((tpIdx) => formatif[st.id]?.[tpIdx] ?? null);
    const rowAvg = averageNumbers(scores);
    return [
      { content: String(idx + 1), styles: { halign: 'center' } },
      { content: st.name, styles: { halign: 'left' } },
      ...scores.map((v) => ({
        content: formatScore(v),
        styles: { halign: 'center' as const },
      })),
      {
        content: formatScore(rowAvg),
        styles: { halign: 'center' as const, fontStyle: 'bold' as const },
      },
    ];
  });

  const colAvgs = allTpIndices.map((tpIdx) =>
    calcFormatifColAvg(students, formatif, tpIdx)
  );
  const overallAvg = averageNumbers(colAvgs);

  body.push([
    { content: 'RATA-RATA', colSpan: 2, styles: { halign: 'center', fontStyle: 'bold' } },
    ...colAvgs.map((avg) => ({
      content: formatScore(avg),
      styles: { halign: 'center' as const, fontStyle: 'bold' as const },
    })),
    {
      content: formatScore(overallAvg),
      styles: { halign: 'center' as const, fontStyle: 'bold' as const },
    },
  ]);

  autoTable(doc, {
    startY: 28,
    margin: { left: 10, right: 10 },
    head,
    body,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 6.3,
      textColor: [0, 0, 0],
      lineColor: [0, 0, 0],
      lineWidth: 0.2,
      cellPadding: { top: 1, bottom: 1, left: 0.6, right: 0.6 },
    },
    headStyles: {
      fillColor: [255, 255, 255],
      textColor: [0, 0, 0],
      fontStyle: 'bold',
      fontSize: 6,
    },
    columnStyles: {
      0: { cellWidth: 7 },
      1: { cellWidth: 42 },
    },
  });

  const finalY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  drawSignatureFooter(doc, state, finalY);
  doc.save(`DAFTAR NILAI FORMATIF_${metadata.className}_${metadata.subjectName}.pdf`);
}

export function downloadSumatifPdf(state: AppState, includeSikap: boolean) {
  const doc = new jsPDF({
    orientation: includeSikap ? 'landscape' : 'portrait',
    unit: 'mm',
    format: 'a4',
  });
  const pageWidth = doc.internal.pageSize.getWidth();
  const { metadata, students, sumatif, formula } = state;

  const title = includeSikap
    ? 'ASESMEN SUMATIF LINGKUP MATERI'
    : 'DAFTAR NILAI ASESMEN SUMATIF LINGKUP MATERI';
  drawStandardHeader(doc, title, state, pageWidth);

  const subColCount = includeSikap ? 4 : 3;
  const totalDataCols = 6 * subColCount + subColCount + 1;

  const row3: RowInput = Array.from({ length: 6 }, (_, i) => ({
    content: `LM ${i + 1}`,
    colSpan: subColCount,
    styles: { halign: 'center' as const },
  }));

  const subHeaders = includeSikap
    ? ['Tes', 'Non\nTes', 'SIKAP']
    : ['Tes', 'Non\nTes'];

  const row4: { content: string; styles: { halign: 'center' } }[] = [];
  for (let i = 1; i <= 6; i++) {
    subHeaders.forEach((h) => row4.push({ content: h, styles: { halign: 'center' } }));
    row4.push({ content: `NS ${i}`, styles: { halign: 'center' } });
  }
  subHeaders.forEach((h) => row4.push({ content: h, styles: { halign: 'center' } }));
  row4.push({ content: 'NS', styles: { halign: 'center' } });

  const head: RowInput[] = [
    [
      { content: 'No', rowSpan: 4, styles: { halign: 'center', valign: 'middle' } },
      { content: 'NAMA SISWA', rowSpan: 4, styles: { halign: 'center', valign: 'middle' } },
      {
        content: metadata.subjectName.toUpperCase(),
        colSpan: totalDataCols,
        styles: { halign: 'center' },
      },
    ],
    [
      {
        content: 'ASESMEN SUMATIF LINGKUP MATERI',
        colSpan: 6 * subColCount,
        styles: { halign: 'center' },
      },
      {
        content: 'ASESMEN SUMATIF AKHIR\nSEMESTER',
        colSpan: subColCount,
        rowSpan: 2,
        styles: { halign: 'center', valign: 'middle' },
      },
      {
        content: 'NILAI\nRAPOR',
        rowSpan: 3,
        styles: { halign: 'center', valign: 'middle' },
      },
    ],
    row3,
    row4,
  ];

  const body: RowInput[] = students.map((st, idx) => {
    const d = sumatif[st.id];
    const cells: { content: string; styles?: Record<string, unknown> }[] = [
      { content: String(idx + 1), styles: { halign: 'center' } },
      { content: st.name, styles: { halign: 'left' } },
    ];
    for (let i = 0; i < 6; i++) {
      const lm = d?.lms[i] ?? { tes: null, nonTes: null, sikap: null };
      cells.push({ content: formatScore(lm.tes), styles: { halign: 'center' } });
      cells.push({ content: formatScore(lm.nonTes), styles: { halign: 'center' } });
      if (includeSikap) {
        cells.push({ content: formatScore(lm.sikap), styles: { halign: 'center' } });
      }
      const ns = calcSumatifNS(lm, includeSikap, formula);
      cells.push({
        content: formatScore(ns),
        styles: { halign: 'center', fontStyle: 'bold' },
      });
    }
    const sas = d?.sas ?? { tes: null, nonTes: null, sikap: null };
    cells.push({ content: formatScore(sas.tes), styles: { halign: 'center' } });
    cells.push({ content: formatScore(sas.nonTes), styles: { halign: 'center' } });
    if (includeSikap) {
      cells.push({ content: formatScore(sas.sikap), styles: { halign: 'center' } });
    }
    const sasNs = calcSumatifNS(sas, includeSikap, formula);
    cells.push({
      content: formatScore(sasNs),
      styles: { halign: 'center', fontStyle: 'bold' },
    });
    const rapor = calcNilaiRapor(d, includeSikap, formula);
    cells.push({
      content: formatScore(rapor),
      styles: { halign: 'center', fontStyle: 'bold' },
    });
    return cells;
  });

  // RATA-RATA row
  const avgCells: { content: string; colSpan?: number; styles: Record<string, unknown> }[] = [
    { content: 'RATA-RATA', colSpan: 2, styles: { halign: 'center', fontStyle: 'bold' } },
  ];
  for (let i = 0; i < 6; i++) {
    avgCells.push({
      content: formatScore(averageNumbers(students.map((s) => sumatif[s.id]?.lms[i]?.tes ?? null))),
      styles: { halign: 'center', fontStyle: 'bold' },
    });
    avgCells.push({
      content: formatScore(averageNumbers(students.map((s) => sumatif[s.id]?.lms[i]?.nonTes ?? null))),
      styles: { halign: 'center', fontStyle: 'bold' },
    });
    if (includeSikap) {
      avgCells.push({
        content: formatScore(averageNumbers(students.map((s) => sumatif[s.id]?.lms[i]?.sikap ?? null))),
        styles: { halign: 'center', fontStyle: 'bold' },
      });
    }
    avgCells.push({
      content: formatScore(
        averageNumbers(
          students.map((s) => {
            const lm = sumatif[s.id]?.lms[i];
            return lm ? calcSumatifNS(lm, includeSikap, formula) : null;
          })
        )
      ),
      styles: { halign: 'center', fontStyle: 'bold' },
    });
  }
  avgCells.push({
    content: formatScore(averageNumbers(students.map((s) => sumatif[s.id]?.sas.tes ?? null))),
    styles: { halign: 'center', fontStyle: 'bold' },
  });
  avgCells.push({
    content: formatScore(averageNumbers(students.map((s) => sumatif[s.id]?.sas.nonTes ?? null))),
    styles: { halign: 'center', fontStyle: 'bold' },
  });
  if (includeSikap) {
    avgCells.push({
      content: formatScore(averageNumbers(students.map((s) => sumatif[s.id]?.sas.sikap ?? null))),
      styles: { halign: 'center', fontStyle: 'bold' },
    });
  }
  avgCells.push({
    content: formatScore(
      averageNumbers(
        students.map((s) => {
          const sas = sumatif[s.id]?.sas;
          return sas ? calcSumatifNS(sas, includeSikap, formula) : null;
        })
      )
    ),
    styles: { halign: 'center', fontStyle: 'bold' },
  });
  avgCells.push({
    content: formatScore(
      averageNumbers(students.map((s) => calcNilaiRapor(sumatif[s.id], includeSikap, formula)))
    ),
    styles: { halign: 'center', fontStyle: 'bold' },
  });
  body.push(avgCells);

  autoTable(doc, {
    startY: 28,
    margin: { left: 8, right: 8 },
    head,
    body,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: includeSikap ? 6.2 : 5.8,
      textColor: [0, 0, 0],
      lineColor: [0, 0, 0],
      lineWidth: 0.2,
      cellPadding: { top: 0.9, bottom: 0.9, left: 0.5, right: 0.5 },
    },
    headStyles: {
      fillColor: [255, 255, 255],
      textColor: [0, 0, 0],
      fontStyle: 'bold',
      fontSize: includeSikap ? 5.8 : 5.3,
    },
    columnStyles: {
      0: { cellWidth: 6.5 },
      1: { cellWidth: includeSikap ? 44 : 36 },
    },
  });

  const finalY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  drawSignatureFooter(doc, state, finalY);
  const prefix = includeSikap ? 'DAFTAR NILAI SUMATIF PAI-PP' : 'DAFTAR NILAI SUMATIF';
  doc.save(`${prefix}_${metadata.className}_${metadata.subjectName}.pdf`);
}

export function downloadHadirPdf(state: AppState) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const { metadata, students, hadir } = state;
  const semNum = metadata.semester.split(' ')[0] || '1';

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(`DAFTAR HADIR PEMBELAJARAN SEMESTER ${semNum}`, pageWidth / 2, 11, { align: 'center' });
  doc.setFontSize(9);
  doc.text(metadata.schoolName.toUpperCase(), pageWidth / 2, 15.5, { align: 'center' });
  doc.text(`TAHUN AJARAN ${metadata.academicYear}`, pageWidth / 2, 20, { align: 'center' });
  doc.text(
    `KELAS : ${metadata.className} / MAPEL : ${metadata.subjectName.toUpperCase()}`,
    pageWidth / 2,
    24.5,
    { align: 'center' }
  );

  const head: RowInput[] = [
    [
      { content: 'NO', rowSpan: 2, styles: { halign: 'center', valign: 'middle' } },
      { content: 'NAMA', rowSpan: 2, styles: { halign: 'center', valign: 'middle' } },
      { content: 'PERTEMUAN KE-', colSpan: 30, styles: { halign: 'center' } },
      { content: 'JUMLAH', colSpan: 3, styles: { halign: 'center' } },
    ],
    [
      ...Array.from({ length: 30 }, (_, i) => ({
        content: String(i + 1),
        styles: { halign: 'center' as const },
      })),
      { content: 'S', styles: { halign: 'center' as const } },
      { content: 'I', styles: { halign: 'center' as const } },
      { content: 'A', styles: { halign: 'center' as const } },
    ],
  ];

  const body: RowInput[] = students.map((st, idx) => {
    const arr = hadir[st.id] ?? Array(30).fill('');
    const sum = calcAttendanceSummary(arr);
    return [
      { content: String(idx + 1), styles: { halign: 'center' } },
      { content: st.name, styles: { halign: 'left' } },
      ...Array.from({ length: 30 }, (_, mIdx) => {
        const stVal = arr[mIdx] ?? '';
        return {
          content: stVal === 'H' ? '•' : stVal,
          styles: { halign: 'center' as const },
        };
      }),
      { content: sum.S ? String(sum.S) : '', styles: { halign: 'center' } },
      { content: sum.I ? String(sum.I) : '', styles: { halign: 'center' } },
      { content: sum.A ? String(sum.A) : '', styles: { halign: 'center' } },
    ];
  });

  autoTable(doc, {
    startY: 28,
    margin: { left: 8, right: 8 },
    head,
    body,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 6.5,
      textColor: [0, 0, 0],
      lineColor: [0, 0, 0],
      lineWidth: 0.2,
      cellPadding: { top: 0.9, bottom: 0.9, left: 0.5, right: 0.5 },
    },
    headStyles: {
      fillColor: [255, 255, 255],
      textColor: [0, 0, 0],
      fontStyle: 'bold',
      fontSize: 6.2,
    },
    columnStyles: {
      0: { cellWidth: 7 },
      1: { cellWidth: 48 },
    },
  });

  const finalY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  drawSignatureFooter(doc, state, finalY);
  doc.save(`DAFTAR HADIR_${metadata.className}_${metadata.subjectName}.pdf`);
}

async function loadLogoBase64(): Promise<string | null> {
  try {
    const res = await fetch('/logo.png');
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export type CoverPaperSize = 'a4' | 'f4';

export async function downloadCoverPdf(
  state: AppState,
  mapelDisplay?: string,
  paperSize: CoverPaperSize = 'a4'
) {
  const format: [number, number] =
    paperSize === 'f4' ? [215.9, 330] : [210, 297];
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const { metadata } = state;

  const semNum = metadata.semester.split(' ')[0] || '1';
  const mapelText = (mapelDisplay || metadata.subjectName).toUpperCase();

  // Symmetric balanced margin (13mm all sides)
  const mTop = 13;
  const mBottom = 13;
  const mRight = 13;
  const mLeft = 13;

  const frameW = pageWidth - mLeft - mRight;
  const frameH = pageHeight - mTop - mBottom;
  const innerPad = 5.5;
  const innerX = mLeft + innerPad;
  const innerY = mTop + innerPad;
  const innerW = frameW - 2 * innerPad;
  const innerH = frameH - 2 * innerPad;
  const centerX = innerX + innerW / 2;

  // Outer thick navy border
  doc.setDrawColor(15, 41, 74); // #0f294a
  doc.setLineWidth(1.6);
  doc.rect(mLeft, mTop, frameW, frameH);

  // Middle gold accent border
  doc.setDrawColor(201, 151, 28); // #c9971c
  doc.setLineWidth(0.85);
  doc.rect(mLeft + 2.8, mTop + 2.8, frameW - 5.6, frameH - 5.6);

  // Inner thin navy border
  doc.setDrawColor(15, 41, 74);
  doc.setLineWidth(0.45);
  doc.rect(innerX, innerY, innerW, innerH);

  // Decorative corner ornaments (all 4 corners)
  const corners = [
    { x: innerX, y: innerY, dx: 1, dy: 1 },
    { x: innerX + innerW, y: innerY, dx: -1, dy: 1 },
    { x: innerX, y: innerY + innerH, dx: 1, dy: -1 },
    { x: innerX + innerW, y: innerY + innerH, dx: -1, dy: -1 },
  ];
  for (const c of corners) {
    doc.setFillColor(201, 151, 28);
    doc.setDrawColor(15, 41, 74);
    doc.setLineWidth(0.35);
    const sqX = c.dx > 0 ? c.x : c.x - 4.5;
    const sqY = c.dy > 0 ? c.y : c.y - 4.5;
    doc.rect(sqX, sqY, 4.5, 4.5, 'FD');

    doc.setDrawColor(15, 41, 74);
    doc.setLineWidth(0.65);
    doc.line(c.x + c.dx * 6.5, c.y + c.dy * 2.2, c.x + c.dx * 16, c.y + c.dy * 2.2);
    doc.line(c.x + c.dx * 2.2, c.y + c.dy * 6.5, c.x + c.dx * 2.2, c.y + c.dy * 16);

    doc.setFillColor(201, 151, 28);
    doc.circle(c.x + c.dx * 7, c.y + c.dy * 7, 1, 'F');
  }

  doc.setDrawColor(0, 0, 0);

  // Responsive vertical layout inside innerH
  const titleStartY = innerY + innerH * 0.08;
  doc.setFont('times', 'bold');
  doc.setTextColor(15, 41, 74);
  doc.setFontSize(15);
  doc.text('DAFTAR NILAI DAN', centerX, titleStartY, { align: 'center' });
  doc.text('DAFTAR HADIR PEMBELAJARAN', centerX, titleStartY + 7, { align: 'center' });
  doc.text(metadata.schoolName.toUpperCase(), centerX, titleStartY + 14, { align: 'center' });
  doc.text(`TAHUN AJARAN ${metadata.academicYear}`, centerX, titleStartY + 21, { align: 'center' });
  doc.text(`SEMESTER ${semNum}`, centerX, titleStartY + 28, { align: 'center' });

  // Center Logo
  const logoData = await loadLogoBase64();
  if (logoData) {
    const logoSize = Math.min(58, innerH * 0.25);
    const logoY = innerY + innerH * 0.31;
    doc.addImage(
      logoData,
      'PNG',
      centerX - logoSize / 2,
      logoY,
      logoSize,
      logoSize
    );
  }

  // Teacher Info Rounded Box (responsive width)
  const boxW = Math.min(116, innerW - 14);
  const boxH = 31;
  const boxX = centerX - boxW / 2;
  const boxY = innerY + innerH * 0.61;
  doc.setDrawColor(15, 41, 74);
  doc.setLineWidth(0.5);
  doc.roundedRect(boxX, boxY, boxW, boxH, 3.5, 3.5, 'S');

  doc.setFont('times', 'bold');
  doc.setTextColor(0, 0, 0);
  doc.setFontSize(10);
  const labelX = boxX + 6;
  const colonX = boxX + 24;
  const valX = boxX + 27.5;

  doc.text('NAMA', labelX, boxY + 9);
  doc.text(':', colonX, boxY + 9);
  doc.text(metadata.teacherName.toUpperCase(), valX, boxY + 9);

  doc.text('NIP', labelX, boxY + 17);
  doc.text(':', colonX, boxY + 17);
  doc.text(metadata.teacherNip || '-', valX, boxY + 17);

  doc.text('MAPEL', labelX, boxY + 25);
  doc.text(':', colonX, boxY + 25);
  const mapelLines = doc.splitTextToSize(mapelText, boxW - 31);
  doc.text(mapelLines, valX, boxY + 25);

  // Divider & Official Footer
  const dividerY = innerY + innerH * 0.79;
  doc.setDrawColor(201, 151, 28);
  doc.setLineWidth(0.9);
  doc.line(innerX + 8, dividerY, innerX + innerW - 8, dividerY);

  const footerY = dividerY + 8;
  doc.setTextColor(0, 0, 0);
  doc.setFont('times', 'normal');
  doc.setFontSize(10.5);
  doc.text('PEMERINTAH KABUPATEN CILACAP', centerX, footerY, { align: 'center' });
  doc.text('DINAS PENDIDIKAN DAN KEBUDAYAAN', centerX, footerY + 5.5, { align: 'center' });

  doc.setFont('times', 'bold');
  doc.setTextColor(15, 41, 74);
  doc.setFontSize(13.5);
  doc.text(metadata.schoolName.toUpperCase(), centerX, footerY + 12, { align: 'center' });

  doc.setTextColor(0, 0, 0);
  doc.setFont('times', 'italic');
  doc.setFontSize(9.5);
  doc.text(
    'Jl. Tugu Timur No. 34 Telp. 0282 – 697072 Kec. Sampang',
    centerX,
    footerY + 18,
    { align: 'center' }
  );

  doc.setFont('times', 'normal');
  doc.setFontSize(10);
  doc.text('C I L A C A P', centerX, footerY + 23.5, { align: 'center' });

  doc.save(`COVER_${paperSize.toUpperCase()}_${metadata.teacherName}_${mapelText}.pdf`);
}

