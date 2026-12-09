import React, { useState } from 'react';
import { Download, FileText, Printer } from 'lucide-react';
import { AppState } from '../types';
import { CoverPaperSize, downloadCoverPdf } from '../utils/pdfExport';
import { exportCoverWord } from '../utils/wordExport';

interface CoverViewProps {
  state: AppState;
  allTeacherSubjects: string[];
}

export const CoverView: React.FC<CoverViewProps> = ({
  state,
  allTeacherSubjects,
}) => {
  const { metadata } = state;
  const [mapelMode, setMapelMode] = useState<'active' | 'all'>('active');
  const [paperSize, setPaperSize] = useState<CoverPaperSize>('a4');

  const uniqueSubjects = Array.from(new Set(allTeacherSubjects));
  const mapelText =
    mapelMode === 'all' && uniqueSubjects.length > 0
      ? uniqueSubjects.join(', ')
      : metadata.subjectName;

  const semNum = metadata.semester.split(' ')[0] || '1';

  const handlePrint = () => {
    window.print();
  };

  const pageSizeCss =
    paperSize === 'f4' ? '215.9mm 330mm' : '210mm 297mm';

  return (
    <div className="space-y-4">
      <style>{`
        @media print {
          @page {
            size: ${pageSizeCss};
            margin: 10mm;
          }
          .cover-sheet-wrapper {
            width: 100% !important;
            max-width: 100% !important;
            height: 100vh !important;
            padding: 0 !important;
            aspect-ratio: auto !important;
            box-shadow: none !important;
          }
        }
      `}</style>

      {/* Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Cetak Cover Daftar Nilai & Daftar Hadir
          </h2>
          <p className="text-xs text-slate-500">
            Data Nama, NIP, dan Mapel otomatis menyesuaikan akun guru yang
            aktif. Responsif A4 & F4.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={paperSize}
            onChange={(e) => setPaperSize(e.target.value as CoverPaperSize)}
            className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-800"
            title="Ukuran Kertas"
          >
            <option value="a4">Kertas A4 (21 × 29,7 cm)</option>
            <option value="f4">Kertas F4 (21,59 × 33 cm)</option>
          </select>

          {uniqueSubjects.length > 1 && (
            <select
              value={mapelMode}
              onChange={(e) =>
                setMapelMode(e.target.value as 'active' | 'all')
              }
              className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700"
            >
              <option value="active">
                Mapel aktif ({metadata.subjectName})
              </option>
              <option value="all">
                Semua mapel guru ({uniqueSubjects.length})
              </option>
            </select>
          )}

          <button
            type="button"
            onClick={() => exportCoverWord(state, mapelText, paperSize)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-1.5 text-xs font-medium transition-colors"
          >
            <FileText className="w-4 h-4" />
            Export Word (.docx)
          </button>
          <button
            type="button"
            onClick={() => downloadCoverPdf(state, mapelText, paperSize)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white px-3.5 py-1.5 text-xs font-medium transition-colors"
          >
            <Download className="w-4 h-4" />
            Download PDF ({paperSize.toUpperCase()})
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-1.5 text-xs font-medium transition-colors"
          >
            <Printer className="w-4 h-4" />
            Cetak
          </button>
        </div>
      </div>

      {/* Cover Preview & Printable Page */}
      <div className="print-container flex justify-center">
        <div
          className="cover-sheet-wrapper bg-white shadow-md w-full max-w-[720px] p-3"
          style={{
            aspectRatio: paperSize === 'f4' ? '215.9 / 330' : '210 / 297',
          }}
        >
          <div className="w-full h-full border-[5px] border-[#0f294a] p-1">
            <div className="w-full h-full border-[3px] border-[#c9971c] p-1">
              <div
                className="relative w-full h-full bg-white border-[1.5px] border-[#0f294a] flex flex-col items-center justify-between px-6 py-8 text-black"
                style={{ fontFamily: "'Times New Roman', Times, serif" }}
              >
                {/* 4 Corner Ornaments */}
                <span className="absolute top-0 left-0 w-3.5 h-3.5 bg-[#c9971c] border-r border-b border-[#0f294a]" />
                <span className="absolute top-0 right-0 w-3.5 h-3.5 bg-[#c9971c] border-l border-b border-[#0f294a]" />
                <span className="absolute bottom-0 left-0 w-3.5 h-3.5 bg-[#c9971c] border-r border-t border-[#0f294a]" />
                <span className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-[#c9971c] border-l border-t border-[#0f294a]" />

                <span className="absolute top-1.5 left-5 w-7 h-0.5 bg-[#0f294a]" />
                <span className="absolute top-5 left-1.5 w-0.5 h-7 bg-[#0f294a]" />
                <span className="absolute top-1.5 right-5 w-7 h-0.5 bg-[#0f294a]" />
                <span className="absolute top-5 right-1.5 w-0.5 h-7 bg-[#0f294a]" />
                <span className="absolute bottom-1.5 left-5 w-7 h-0.5 bg-[#0f294a]" />
                <span className="absolute bottom-5 left-1.5 w-0.5 h-7 bg-[#0f294a]" />
                <span className="absolute bottom-1.5 right-5 w-7 h-0.5 bg-[#0f294a]" />
                <span className="absolute bottom-5 right-1.5 w-0.5 h-7 bg-[#0f294a]" />

                {/* Title */}
                <div className="text-center font-bold uppercase leading-snug space-y-0.5 text-base sm:text-lg text-[#0f294a]">
                  <div>DAFTAR NILAI DAN</div>
                  <div>DAFTAR HADIR PEMBELAJARAN</div>
                  <div>{metadata.schoolName}</div>
                  <div>TAHUN AJARAN {metadata.academicYear}</div>
                  <div>SEMESTER {semNum}</div>
                </div>

                {/* Logo */}
                <div className="my-2">
                  <img
                    src="/logo.png"
                    alt="Logo SMP Negeri 1 Sampang"
                    className="w-36 h-36 sm:w-44 sm:h-44 object-contain mx-auto"
                  />
                </div>

                {/* Teacher Info Box */}
                <div className="w-full max-w-sm border-2 border-[#0f294a] bg-slate-50/60 print:bg-white rounded-xl px-5 py-3 text-xs sm:text-sm font-bold">
                  <table className="w-full border-collapse">
                    <tbody>
                      <tr>
                        <td className="w-16 py-0.5 align-top">NAMA</td>
                        <td className="w-3 py-0.5 align-top">:</td>
                        <td className="py-0.5 uppercase">
                          {metadata.teacherName}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-0.5 align-top">NIP</td>
                        <td className="py-0.5 align-top">:</td>
                        <td className="py-0.5">{metadata.teacherNip || '-'}</td>
                      </tr>
                      <tr>
                        <td className="py-0.5 align-top">MAPEL</td>
                        <td className="py-0.5 align-top">:</td>
                        <td className="py-0.5 uppercase">{mapelText}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Divider & Official School Footer */}
                <div className="w-full pt-2 space-y-2 text-center">
                  <div className="border-t-2 border-[#c9971c] mx-3" />
                  <div className="space-y-0.5 pt-1">
                    <div className="text-xs sm:text-sm">
                      PEMERINTAH KABUPATEN CILACAP
                    </div>
                    <div className="text-xs sm:text-sm">
                      DINAS PENDIDIKAN DAN KEBUDAYAAN
                    </div>
                    <div className="text-base sm:text-lg font-bold uppercase text-[#0f294a]">
                      {metadata.schoolName}
                    </div>
                    <div className="text-[11px] sm:text-xs italic">
                      Jl. Tugu Timur No. 34 Telp. 0282 – 697072 Kec. Sampang
                    </div>
                    <div className="text-xs tracking-[0.25em] font-semibold">
                      CILACAP
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
