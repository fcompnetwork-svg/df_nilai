import {
  AlignmentType,
  BorderStyle,
  convertMillimetersToTwip,
  Document,
  ImageRun,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { AppState } from '../types';
import { CoverPaperSize } from './pdfExport';

async function fetchLogoArrayBuffer(): Promise<ArrayBuffer | null> {
  try {
    const res = await fetch('/logo.png');
    if (!res.ok) return null;
    return await res.arrayBuffer();
  } catch {
    return null;
  }
}

export async function exportCoverWord(
  state: AppState,
  mapelDisplay?: string,
  paperSize: CoverPaperSize = 'a4'
) {
  const { metadata } = state;
  const semNum = metadata.semester.split(' ')[0] || '1';
  const mapelText = (mapelDisplay || metadata.subjectName).toUpperCase();

  const pageWidthMm = paperSize === 'f4' ? 215.9 : 210;
  const pageHeightMm = paperSize === 'f4' ? 330 : 297;
  const marginMm = 15;

  const logoBuf = await fetchLogoArrayBuffer();

  const titleLines = [
    'DAFTAR NILAI DAN',
    'DAFTAR HADIR PEMBELAJARAN',
    metadata.schoolName.toUpperCase(),
    `TAHUN AJARAN ${metadata.academicYear}`,
    `SEMESTER ${semNum}`,
  ];

  const titleParagraphs = titleLines.map(
    (line, idx) =>
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: idx === titleLines.length - 1 ? 360 : 80 },
        children: [
          new TextRun({
            text: line,
            bold: true,
            size: 32, // 16pt
            font: 'Times New Roman',
            color: '0F294A',
          }),
        ],
      })
  );

  const logoParagraph = logoBuf
    ? new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 240, after: 420 },
        children: [
          new ImageRun({
            data: new Uint8Array(logoBuf),
            type: 'png',
            transformation: { width: 185, height: 185 },
          }),
        ],
      })
    : new Paragraph({ text: '' });

  const makeInfoRow = (label: string, value: string) =>
    new TableRow({
      children: [
        new TableCell({
          width: { size: 1800, type: WidthType.DXA },
          margins: { top: 80, bottom: 80, left: 160, right: 60 },
          borders: {
            top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
            bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
            left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
            right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
          },
          children: [
            new Paragraph({
              children: [
                new TextRun({
                  text: label,
                  bold: true,
                  size: 22,
                  font: 'Times New Roman',
                }),
              ],
            }),
          ],
        }),
        new TableCell({
          width: { size: 300, type: WidthType.DXA },
          margins: { top: 80, bottom: 80, left: 40, right: 40 },
          borders: {
            top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
            bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
            left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
            right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
          },
          children: [
            new Paragraph({
              children: [
                new TextRun({
                  text: ':',
                  bold: true,
                  size: 22,
                  font: 'Times New Roman',
                }),
              ],
            }),
          ],
        }),
        new TableCell({
          width: { size: 4900, type: WidthType.DXA },
          margins: { top: 80, bottom: 80, left: 60, right: 160 },
          borders: {
            top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
            bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
            left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
            right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
          },
          children: [
            new Paragraph({
              children: [
                new TextRun({
                  text: value,
                  bold: true,
                  size: 22,
                  font: 'Times New Roman',
                }),
              ],
            }),
          ],
        }),
      ],
    });

  // Outer bordered wrapper cell to create a clean card box around NAMA / NIP / MAPEL
  const innerInfoTable = new Table({
    alignment: AlignmentType.CENTER,
    width: { size: 7000, type: WidthType.DXA },
    rows: [
      makeInfoRow('NAMA', metadata.teacherName.toUpperCase()),
      makeInfoRow('NIP', metadata.teacherNip || '-'),
      makeInfoRow('MAPEL', mapelText),
    ],
  });

  const infoBoxTable = new Table({
    alignment: AlignmentType.CENTER,
    width: { size: 7400, type: WidthType.DXA },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            margins: { top: 120, bottom: 120, left: 160, right: 160 },
            shading: { fill: 'F8FAFC' },
            borders: {
              top: { style: BorderStyle.SINGLE, size: 12, color: '0F294A' },
              bottom: { style: BorderStyle.SINGLE, size: 12, color: '0F294A' },
              left: { style: BorderStyle.SINGLE, size: 12, color: '0F294A' },
              right: { style: BorderStyle.SINGLE, size: 12, color: '0F294A' },
            },
            children: [innerInfoTable],
          }),
        ],
      }),
    ],
  });

  const dividerParagraph = new Paragraph({
    spacing: { before: 480, after: 200 },
    border: {
      bottom: { style: BorderStyle.SINGLE, size: 18, color: 'C9971C' },
    },
    children: [],
  });

  const footerParagraphs = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 60 },
      children: [
        new TextRun({
          text: 'PEMERINTAH KABUPATEN CILACAP',
          size: 22,
          font: 'Times New Roman',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 80 },
      children: [
        new TextRun({
          text: 'DINAS PENDIDIKAN DAN KEBUDAYAAN',
          size: 22,
          font: 'Times New Roman',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 60 },
      children: [
        new TextRun({
          text: metadata.schoolName.toUpperCase(),
          bold: true,
          size: 28,
          font: 'Times New Roman',
          color: '0F294A',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 60 },
      children: [
        new TextRun({
          text: 'Jl. Tugu Timur No. 34 Telp. 0282 – 697072 Kec. Sampang',
          italics: true,
          size: 20,
          font: 'Times New Roman',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          text: 'C I L A C A P',
          bold: true,
          size: 22,
          font: 'Times New Roman',
        }),
      ],
    }),
  ];

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: {
              width: convertMillimetersToTwip(pageWidthMm),
              height: convertMillimetersToTwip(pageHeightMm),
            },
            margin: {
              top: convertMillimetersToTwip(marginMm),
              bottom: convertMillimetersToTwip(marginMm),
              left: convertMillimetersToTwip(marginMm),
              right: convertMillimetersToTwip(marginMm),
            },
            borders: {
              pageBorderTop: {
                style: BorderStyle.DOUBLE,
                size: 24,
                space: 18,
                color: '0F294A',
              },
              pageBorderBottom: {
                style: BorderStyle.DOUBLE,
                size: 24,
                space: 18,
                color: '0F294A',
              },
              pageBorderLeft: {
                style: BorderStyle.DOUBLE,
                size: 24,
                space: 18,
                color: '0F294A',
              },
              pageBorderRight: {
                style: BorderStyle.DOUBLE,
                size: 24,
                space: 18,
                color: '0F294A',
              },
            },
          },
        },
        children: [
          new Paragraph({ spacing: { before: 120 }, text: '' }),
          ...titleParagraphs,
          logoParagraph,
          infoBoxTable,
          dividerParagraph,
          ...footerParagraphs,
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `COVER_${paperSize.toUpperCase()}_${metadata.teacherName}_${mapelText}.docx`;
  a.click();
  URL.revokeObjectURL(url);
}

