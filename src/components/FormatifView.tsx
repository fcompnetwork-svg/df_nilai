import React, { useState } from 'react';
import { Download, FileSpreadsheet, Printer } from 'lucide-react';
import { AppState } from '../types';
import {
  averageNumbers,
  calcFormatifColAvg,
  formatScore,
} from '../utils/calculations';
import { exportFormatifExcel } from '../utils/excel';
import { downloadFormatifPdf, FORMATIF_LM_GROUPS } from '../utils/pdfExport';
import { DocHeader, DocSignatureFooter } from './PrintHeaderFooter';

interface FormatifViewProps {
  state: AppState;
  onChangeScore: (studentId: string, tpIdx: number, val: number | null) => void;
}

export const FormatifView: React.FC<FormatifViewProps> = ({
  state,
  onChangeScore,
}) => {
  const { metadata, students, formatif } = state;
  const [showLmRow, setShowLmRow] = useState(true);

  const allTpIndices = Array.from({ length: 20 }, (_, i) => i);

  const handlePrint = () => {
    window.print();
  };

  const handleCellKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    rowIdx: number,
    tpIdx: number
  ) => {
    if (e.key === 'Enter' || e.key === 'ArrowDown') {
      e.preventDefault();
      const next = document.querySelector<HTMLInputElement>(
        `input[data-fcell="${rowIdx + 1}:${tpIdx}"]`
      );
      next?.focus();
      next?.select();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = document.querySelector<HTMLInputElement>(
        `input[data-fcell="${rowIdx - 1}:${tpIdx}"]`
      );
      prev?.focus();
      prev?.select();
    }
  };

  const colAvgs = allTpIndices.map((tpIdx) =>
    calcFormatifColAvg(students, formatif, tpIdx)
  );
  const overallAvg = averageNumbers(colAvgs);
  const headerRowSpan = showLmRow ? 3 : 2;

  return (
    <div className="space-y-4">
      <style>{`@media print { @page { size: A4 portrait; margin: 10mm; } }`}</style>

      {/* Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Daftar Nilai Asesmen Formatif (TP 1 – TP 20)
            </h2>
            <p className="text-xs text-slate-500">
              Format cetak A4 Portrait. Nilai otomatis tersimpan ke database.
            </p>
          </div>

          <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={showLmRow}
              onChange={(e) => setShowLmRow(e.target.checked)}
              className="rounded border-slate-300 text-blue-600"
            />
            <span>Tampilkan baris LM (LM 1 – LM 6)</span>
          </label>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => exportFormatifExcel(state)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 px-3 py-1.5 text-xs font-medium transition-colors"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Export Excel
          </button>
          <button
            type="button"
            onClick={() => downloadFormatifPdf(state, showLmRow)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white px-3.5 py-1.5 text-xs font-medium transition-colors"
          >
            <Download className="w-4 h-4" />
            Download PDF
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

      {/* Printable Sheet */}
      <div className="print-container bg-white p-5 rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <div className="hidden print:block">
          <DocHeader title="DAFTAR NILAI ASESMEN FORMATIF" metadata={metadata} />
        </div>

        <table className="print-table w-full border-collapse border border-slate-200 print:border-black text-[11px] rounded-lg overflow-hidden">
          <thead>
            <tr className="bg-[#0f172a] text-white print:bg-white print:text-black">
              <th
                rowSpan={headerRowSpan}
                className="border border-slate-700 print:border-black px-2 py-2 text-center w-9 font-semibold"
              >
                No
              </th>
              <th
                rowSpan={headerRowSpan}
                className="border border-slate-700 print:border-black px-3 py-2 text-left min-w-[190px] font-semibold"
              >
                NAMA SISWA
              </th>
              <th
                colSpan={20}
                className="border border-slate-700 print:border-black px-2 py-1.5 text-center font-bold uppercase bg-[#162a56] print:bg-white"
              >
                ASESMEN FORMATIF — {metadata.subjectName}
              </th>
              <th
                rowSpan={headerRowSpan}
                className="border border-slate-700 print:border-black px-2 py-2 text-center w-20 font-semibold leading-tight"
              >
                Rata-
                <br />
                rata
                <br />
                Siswa
              </th>
            </tr>
            {showLmRow && (
              <tr className="bg-[#1e293b] text-slate-200 print:bg-white print:text-black">
                {FORMATIF_LM_GROUPS.map((g) => (
                  <th
                    key={g.id}
                    colSpan={g.tpIndices.length}
                    className="border border-slate-700 print:border-black px-1 py-1 text-center font-semibold"
                  >
                    {g.label}
                  </th>
                ))}
              </tr>
            )}
            <tr className="bg-[#0f172a] text-white print:bg-white print:text-black">
              {allTpIndices.map((tpIdx) => (
                <th
                  key={tpIdx}
                  className="border border-slate-700 print:border-black px-0.5 py-1.5 text-center font-semibold w-10"
                >
                  TP {tpIdx + 1}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {students.map((st, idx) => {
              const scores = formatif[st.id] ?? Array(20).fill(null);
              const studentAvg = averageNumbers(scores);

              return (
                <tr key={st.id} className="hover:bg-blue-50/40">
                  <td className="border border-slate-200 print:border-black px-1 py-1 text-center text-slate-600 print:text-black">
                    {idx + 1}
                  </td>
                  <td className="border border-slate-200 print:border-black px-2.5 py-1 font-medium text-slate-800 print:text-black whitespace-nowrap">
                    {st.name}
                  </td>
                  {allTpIndices.map((tpIdx) => {
                    const val = scores[tpIdx];
                    return (
                      <td
                        key={tpIdx}
                        className="border border-slate-200 print:border-black p-0 text-center"
                      >
                        <input
                          type="number"
                          min={0}
                          max={100}
                          data-fcell={`${idx}:${tpIdx}`}
                          value={val ?? ''}
                          onKeyDown={(e) => handleCellKeyDown(e, idx, tpIdx)}
                          onChange={(e) => {
                            const raw = e.target.value;
                            if (raw === '') {
                              onChangeScore(st.id, tpIdx, null);
                            } else {
                              const num = Math.max(
                                0,
                                Math.min(100, Number(raw))
                              );
                              onChangeScore(st.id, tpIdx, num);
                            }
                          }}
                          className="w-full h-7 text-center text-[11px] bg-transparent focus:bg-blue-50 focus:outline-none"
                        />
                      </td>
                    );
                  })}
                  <td className="border border-slate-200 print:border-black px-1 py-1 text-center font-semibold text-blue-600 print:text-black bg-slate-50/60 print:bg-white">
                    {studentAvg !== null ? formatScore(studentAvg) : '-'}
                  </td>
                </tr>
              );
            })}

            {/* Baris RATA-RATA */}
            <tr className="bg-slate-100 print:bg-white font-bold">
              <td
                colSpan={2}
                className="border border-slate-200 print:border-black px-2 py-1.5 text-center"
              >
                RATA-RATA
              </td>
              {colAvgs.map((avg, idx) => (
                <td
                  key={idx}
                  className="border border-slate-200 print:border-black px-0.5 py-1.5 text-center"
                >
                  {formatScore(avg)}
                </td>
              ))}
              <td className="border border-slate-200 print:border-black px-1 py-1.5 text-center text-blue-700 print:text-black">
                {overallAvg !== null ? formatScore(overallAvg) : '-'}
              </td>
            </tr>
          </tbody>
        </table>

        <div className="hidden print:block">
          <DocSignatureFooter metadata={metadata} />
        </div>
      </div>
    </div>
  );
};
