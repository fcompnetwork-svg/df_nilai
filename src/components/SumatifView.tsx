import React, { useState } from 'react';
import {
  AlertCircle,
  Calculator,
  Download,
  FileSpreadsheet,
  Printer,
} from 'lucide-react';
import { AppState, FormulaConfig, SumatifComponentScore } from '../types';
import { isPaiPpSubject } from '../data/defaultData';
import {
  averageNumbers,
  calcNilaiRapor,
  calcSumatifNS,
  formatScore,
} from '../utils/calculations';
import { exportSumatifExcel } from '../utils/excel';
import { downloadSumatifPdf } from '../utils/pdfExport';
import { DocHeader, DocSignatureFooter } from './PrintHeaderFooter';

interface SumatifViewProps {
  state: AppState;
  includeSikap: boolean;
  onChangeScore: (
    studentId: string,
    target: { type: 'lm'; lmIdx: number } | { type: 'sas' },
    field: keyof SumatifComponentScore,
    val: number | null
  ) => void;
  onChangeFormula: (formula: FormulaConfig) => void;
}

export const SumatifView: React.FC<SumatifViewProps> = ({
  state,
  includeSikap,
  onChangeScore,
  onChangeFormula,
}) => {
  const { metadata, students, sumatif, formula } = state;
  const isPaiPp = isPaiPpSubject(metadata.subjectName);
  const [showFormula, setShowFormula] = useState(false);

  const handlePrint = () => {
    window.print();
  };

  const handleCellKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    rowIdx: number,
    colKey: string
  ) => {
    if (e.key === 'Enter' || e.key === 'ArrowDown') {
      e.preventDefault();
      const next = document.querySelector<HTMLInputElement>(
        `input[data-cell="${rowIdx + 1}:${colKey}"]`
      );
      next?.focus();
      next?.select();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = document.querySelector<HTMLInputElement>(
        `input[data-cell="${rowIdx - 1}:${colKey}"]`
      );
      prev?.focus();
      prev?.select();
    }
  };

  const renderNumberInput = (
    val: number | null | undefined,
    onChange: (num: number | null) => void,
    rowIdx: number,
    colKey: string
  ) => (
    <input
      type="number"
      min={0}
      max={100}
      data-cell={`${rowIdx}:${colKey}`}
      value={val ?? ''}
      onKeyDown={(e) => handleCellKeyDown(e, rowIdx, colKey)}
      onChange={(e) => {
        const raw = e.target.value;
        if (raw === '') onChange(null);
        else onChange(Math.max(0, Math.min(100, Number(raw))));
      }}
      className="w-full h-7 text-center text-[11px] bg-transparent focus:bg-blue-50 focus:ring-1 focus:ring-inset focus:ring-blue-500 focus:outline-none"
    />
  );

  // Column averages for RATA-RATA row
  const lmAverages = Array.from({ length: 6 }, (_, lmIdx) => {
    const tesAvg = averageNumbers(
      students.map((s) => sumatif[s.id]?.lms[lmIdx]?.tes ?? null)
    );
    const nonTesAvg = averageNumbers(
      students.map((s) => sumatif[s.id]?.lms[lmIdx]?.nonTes ?? null)
    );
    const sikapAvg = includeSikap
      ? averageNumbers(
          students.map((s) => sumatif[s.id]?.lms[lmIdx]?.sikap ?? null)
        )
      : null;
    const nsAvg = averageNumbers(
      students.map((s) => {
        const lm = sumatif[s.id]?.lms[lmIdx];
        return lm ? calcSumatifNS(lm, includeSikap, formula) : null;
      })
    );
    return { tesAvg, nonTesAvg, sikapAvg, nsAvg };
  });

  const sasAverages = {
    tesAvg: averageNumbers(students.map((s) => sumatif[s.id]?.sas.tes ?? null)),
    nonTesAvg: averageNumbers(
      students.map((s) => sumatif[s.id]?.sas.nonTes ?? null)
    ),
    sikapAvg: includeSikap
      ? averageNumbers(students.map((s) => sumatif[s.id]?.sas.sikap ?? null))
      : null,
    nsAvg: averageNumbers(
      students.map((s) => {
        const sas = sumatif[s.id]?.sas;
        return sas ? calcSumatifNS(sas, includeSikap, formula) : null;
      })
    ),
  };

  const raporAvg = averageNumbers(
    students.map((s) => calcNilaiRapor(sumatif[s.id], includeSikap, formula))
  );

  const subColCount = includeSikap ? 4 : 3;
  const totalDataCols = 6 * subColCount + subColCount + 1;

  return (
    <div className="space-y-4">
      <style>{`@media print { @page { size: A4 ${
        includeSikap ? 'landscape' : 'portrait'
      }; margin: 8mm; } }`}</style>

      {/* Toolbar */}
      <div className="no-print space-y-3 bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              {includeSikap
                ? 'Daftar Nilai Sumatif PAI-PP (dengan Kolom SIKAP)'
                : 'Daftar Nilai Asesmen Sumatif Lingkup Materi'}
            </h2>
            <p className="text-xs text-slate-500">
              Rumus Rapor:{' '}
              <strong>
                {formula.raporMode === 'average'
                  ? 'Rata-rata (LM 1–6 + SAS)'
                  : `Bobot LM ${formula.lmWeight}% + SAS ${formula.sasWeight}%`}
              </strong>
              {includeSikap && (
                <>
                  {' '}
                  • Rumus NS:{' '}
                  <strong>
                    {formula.paippMode === 'average'
                      ? 'Rata-rata Tes, Non Tes, SIKAP'
                      : `Bobot Tes ${formula.tesWeight}% / Non Tes ${formula.nonTesWeight}% / Sikap ${formula.sikapWeight}%`}
                  </strong>
                </>
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowFormula((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                showFormula
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700'
              }`}
            >
              <Calculator className="w-4 h-4" />
              Atur Rumus Nilai
            </button>
            <button
              type="button"
              onClick={() => exportSumatifExcel(state, includeSikap)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 px-3 py-1.5 text-xs font-medium transition-colors"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Export Excel
            </button>
            <button
              type="button"
              onClick={() => downloadSumatifPdf(state, includeSikap)}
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

        {showFormula && (
          <div className="pt-3 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2">
              <div className="font-bold text-slate-800">
                Rumus NILAI RAPOR
              </div>
              <div className="flex flex-wrap gap-4">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    checked={formula.raporMode === 'average'}
                    onChange={() =>
                      onChangeFormula({ ...formula, raporMode: 'average' })
                    }
                  />
                  Rata-rata (LM 1–6 + SAS)
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    checked={formula.raporMode === 'weighted'}
                    onChange={() =>
                      onChangeFormula({ ...formula, raporMode: 'weighted' })
                    }
                  />
                  Pembobotan (%)
                </label>
              </div>
              {formula.raporMode === 'weighted' && (
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <label className="flex items-center gap-1.5">
                    Bobot LM (%):
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={formula.lmWeight}
                      onChange={(e) =>
                        onChangeFormula({
                          ...formula,
                          lmWeight: Number(e.target.value) || 0,
                        })
                      }
                      className="w-16 rounded border border-slate-300 bg-white px-2 py-1 text-center"
                    />
                  </label>
                  <label className="flex items-center gap-1.5">
                    Bobot SAS (%):
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={formula.sasWeight}
                      onChange={(e) =>
                        onChangeFormula({
                          ...formula,
                          sasWeight: Number(e.target.value) || 0,
                        })
                      }
                      className="w-16 rounded border border-slate-300 bg-white px-2 py-1 text-center"
                    />
                  </label>
                </div>
              )}
            </div>

            {includeSikap && (
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2">
                <div className="font-bold text-slate-800">
                  Rumus NS PAI-PP (Tes, Non Tes, SIKAP)
                </div>
                <div className="flex flex-wrap gap-4">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      checked={formula.paippMode === 'average'}
                      onChange={() =>
                        onChangeFormula({ ...formula, paippMode: 'average' })
                      }
                    />
                    Rata-rata komponen terisi
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      checked={formula.paippMode === 'weighted'}
                      onChange={() =>
                        onChangeFormula({ ...formula, paippMode: 'weighted' })
                      }
                    />
                    Pembobotan (%)
                  </label>
                </div>
                {formula.paippMode === 'weighted' && (
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <label className="flex items-center gap-1">
                      Tes:
                      <input
                        type="number"
                        value={formula.tesWeight}
                        onChange={(e) =>
                          onChangeFormula({
                            ...formula,
                            tesWeight: Number(e.target.value) || 0,
                          })
                        }
                        className="w-14 rounded border border-slate-300 bg-white px-2 py-1 text-center"
                      />
                    </label>
                    <label className="flex items-center gap-1">
                      Non Tes:
                      <input
                        type="number"
                        value={formula.nonTesWeight}
                        onChange={(e) =>
                          onChangeFormula({
                            ...formula,
                            nonTesWeight: Number(e.target.value) || 0,
                          })
                        }
                        className="w-14 rounded border border-slate-300 bg-white px-2 py-1 text-center"
                      />
                    </label>
                    <label className="flex items-center gap-1">
                      Sikap:
                      <input
                        type="number"
                        value={formula.sikapWeight}
                        onChange={(e) =>
                          onChangeFormula({
                            ...formula,
                            sikapWeight: Number(e.target.value) || 0,
                          })
                        }
                        className="w-14 rounded border border-slate-300 bg-white px-2 py-1 text-center"
                      />
                    </label>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Contextual Notice */}
      {includeSikap && !isPaiPp && (
        <div className="no-print flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>
            Format ini khusus untuk mata pelajaran <strong>PAI</strong> dan{' '}
            <strong>Pendidikan Pancasila</strong>. Mapel aktif saat ini adalah{' '}
            <strong>{metadata.subjectName}</strong>.
          </span>
        </div>
      )}

      {/* Printable Sheet */}
      <div className="print-container bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <div className="hidden print:block">
          <DocHeader
            title={
              includeSikap
                ? 'ASESMEN SUMATIF LINGKUP MATERI'
                : 'DAFTAR NILAI ASESMEN SUMATIF LINGKUP MATERI'
            }
            metadata={metadata}
          />
        </div>

        <table className="print-table w-full border-collapse border border-slate-200 print:border-black text-[11px] rounded-lg overflow-hidden">
          <thead>
            <tr className="bg-[#0f172a] text-white print:bg-white print:text-black">
              <th
                rowSpan={4}
                className="sticky left-0 z-20 bg-[#0f172a] print:static print:bg-white border border-slate-700 print:border-black px-2 py-2 text-center w-9 font-semibold"
              >
                No
              </th>
              <th
                rowSpan={4}
                className="sticky left-9 z-20 bg-[#0f172a] print:static print:bg-white border border-slate-700 print:border-black px-3 py-2 text-left min-w-[180px] font-semibold"
              >
                NAMA SISWA
              </th>
              <th
                colSpan={totalDataCols}
                className="border border-slate-700 print:border-black px-2 py-1.5 text-center font-bold uppercase bg-[#162a56] print:bg-white"
              >
                {metadata.subjectName}
              </th>
            </tr>
            <tr className="bg-[#1e293b] text-slate-100 print:bg-white print:text-black">
              <th
                colSpan={6 * subColCount}
                className="border border-slate-700 print:border-black px-1 py-1 text-center font-semibold"
              >
                ASESMEN SUMATIF LINGKUP MATERI
              </th>
              <th
                colSpan={subColCount}
                rowSpan={2}
                className="border border-slate-700 print:border-black px-1.5 py-1 text-center font-semibold"
              >
                ASESMEN SUMATIF AKHIR SEMESTER
              </th>
              <th
                rowSpan={3}
                className="border border-slate-700 print:border-black px-2 py-1 text-center font-bold w-14 bg-[#162a56] print:bg-white"
              >
                NILAI RAPOR
              </th>
            </tr>
            <tr className="bg-[#1e293b] text-slate-200 print:bg-white print:text-black">
              {Array.from({ length: 6 }, (_, i) => (
                <th
                  key={i}
                  colSpan={subColCount}
                  className="border border-slate-700 print:border-black px-1 py-1 text-center font-semibold"
                >
                  LM {i + 1}
                </th>
              ))}
            </tr>
            <tr className="bg-[#0f172a] text-white print:bg-white print:text-black">
              {Array.from({ length: 6 }, (_, i) => (
                <React.Fragment key={i}>
                  <th className="border border-slate-700 print:border-black px-1 py-1 text-center w-10">
                    Tes
                  </th>
                  <th className="border border-slate-700 print:border-black px-1 py-1 text-center w-11">
                    Non Tes
                  </th>
                  {includeSikap && (
                    <th className="border border-slate-700 print:border-black px-1 py-1 text-center w-11">
                      SIKAP
                    </th>
                  )}
                  <th className="border border-slate-700 print:border-black px-1 py-1 text-center font-bold bg-[#162a56] print:bg-white w-10">
                    NS {i + 1}
                  </th>
                </React.Fragment>
              ))}
              {/* SAS sub-columns */}
              <th className="border border-slate-700 print:border-black px-1 py-1 text-center w-10">
                Tes
              </th>
              <th className="border border-slate-700 print:border-black px-1 py-1 text-center w-11">
                Non Tes
              </th>
              {includeSikap && (
                <th className="border border-slate-700 print:border-black px-1 py-1 text-center w-11">
                  SIKAP
                </th>
              )}
              <th className="border border-slate-700 print:border-black px-1 py-1 text-center font-bold bg-[#162a56] print:bg-white w-10">
                NS
              </th>
            </tr>
          </thead>

          <tbody>
            {students.map((st, idx) => {
              const data = sumatif[st.id];
              const rapor = calcNilaiRapor(data, includeSikap, formula);

              return (
                <tr key={st.id} className="group hover:bg-blue-50/40">
                  <td className="sticky left-0 z-10 bg-white group-hover:bg-blue-50/40 print:static print:bg-white border border-slate-200 print:border-black px-1 py-1 text-center text-slate-600 print:text-black">
                    {idx + 1}
                  </td>
                  <td className="sticky left-9 z-10 bg-white group-hover:bg-blue-50/40 print:static print:bg-white border border-slate-200 print:border-black px-2.5 py-1 font-medium text-slate-800 print:text-black whitespace-nowrap">
                    {st.name}
                  </td>

                  {Array.from({ length: 6 }, (_, lmIdx) => {
                    const lm = data?.lms[lmIdx] ?? {
                      tes: null,
                      nonTes: null,
                      sikap: null,
                    };
                    const ns = calcSumatifNS(lm, includeSikap, formula);

                    return (
                      <React.Fragment key={lmIdx}>
                        <td className="border border-slate-200 print:border-black p-0">
                          {renderNumberInput(
                            lm.tes,
                            (val) =>
                              onChangeScore(
                                st.id,
                                { type: 'lm', lmIdx },
                                'tes',
                                val
                              ),
                            idx,
                            `lm${lmIdx}-tes`
                          )}
                        </td>
                        <td className="border border-slate-200 print:border-black p-0">
                          {renderNumberInput(
                            lm.nonTes,
                            (val) =>
                              onChangeScore(
                                st.id,
                                { type: 'lm', lmIdx },
                                'nonTes',
                                val
                              ),
                            idx,
                            `lm${lmIdx}-nonTes`
                          )}
                        </td>
                        {includeSikap && (
                          <td className="border border-slate-200 print:border-black p-0">
                            {renderNumberInput(
                              lm.sikap,
                              (val) =>
                                onChangeScore(
                                  st.id,
                                  { type: 'lm', lmIdx },
                                  'sikap',
                                  val
                                ),
                              idx,
                              `lm${lmIdx}-sikap`
                            )}
                          </td>
                        )}
                        <td className="border border-slate-200 print:border-black px-1 py-1 text-center font-semibold bg-slate-50 text-slate-700 print:text-black print:bg-white">
                          {formatScore(ns)}
                        </td>
                      </React.Fragment>
                    );
                  })}

                  {/* SAS */}
                  <td className="border border-slate-200 print:border-black p-0">
                    {renderNumberInput(
                      data?.sas.tes,
                      (val) => onChangeScore(st.id, { type: 'sas' }, 'tes', val),
                      idx,
                      'sas-tes'
                    )}
                  </td>
                  <td className="border border-slate-200 print:border-black p-0">
                    {renderNumberInput(
                      data?.sas.nonTes,
                      (val) =>
                        onChangeScore(st.id, { type: 'sas' }, 'nonTes', val),
                      idx,
                      'sas-nonTes'
                    )}
                  </td>
                  {includeSikap && (
                    <td className="border border-slate-200 print:border-black p-0">
                      {renderNumberInput(
                        data?.sas.sikap,
                        (val) =>
                          onChangeScore(st.id, { type: 'sas' }, 'sikap', val),
                        idx,
                        'sas-sikap'
                      )}
                    </td>
                  )}
                  <td className="border border-slate-200 print:border-black px-1 py-1 text-center font-semibold bg-slate-50 text-slate-700 print:text-black print:bg-white">
                    {formatScore(
                      data ? calcSumatifNS(data.sas, includeSikap, formula) : null
                    )}
                  </td>

                  {/* NILAI RAPOR */}
                  <td className="border border-slate-200 print:border-black px-1.5 py-1 text-center font-bold text-blue-700 bg-blue-50/50 print:text-black print:bg-white">
                    {rapor !== null ? formatScore(rapor) : '-'}
                  </td>
                </tr>
              );
            })}

            {/* Baris RATA-RATA */}
            <tr className="bg-slate-100 print:bg-white font-bold">
              <td
                colSpan={2}
                className="sticky left-0 z-10 bg-slate-100 print:static print:bg-white border border-slate-200 print:border-black px-2 py-1.5 text-center"
              >
                RATA-RATA
              </td>
              {lmAverages.map((avg, idx) => (
                <React.Fragment key={idx}>
                  <td className="border border-slate-200 print:border-black px-0.5 py-1.5 text-center">
                    {formatScore(avg.tesAvg)}
                  </td>
                  <td className="border border-slate-200 print:border-black px-0.5 py-1.5 text-center">
                    {formatScore(avg.nonTesAvg)}
                  </td>
                  {includeSikap && (
                    <td className="border border-slate-200 print:border-black px-0.5 py-1.5 text-center">
                      {formatScore(avg.sikapAvg)}
                    </td>
                  )}
                  <td className="border border-slate-200 print:border-black px-0.5 py-1.5 text-center">
                    {formatScore(avg.nsAvg)}
                  </td>
                </React.Fragment>
              ))}
              <td className="border border-slate-200 print:border-black px-0.5 py-1.5 text-center">
                {formatScore(sasAverages.tesAvg)}
              </td>
              <td className="border border-slate-200 print:border-black px-0.5 py-1.5 text-center">
                {formatScore(sasAverages.nonTesAvg)}
              </td>
              {includeSikap && (
                <td className="border border-slate-200 print:border-black px-0.5 py-1.5 text-center">
                  {formatScore(sasAverages.sikapAvg)}
                </td>
              )}
              <td className="border border-slate-200 print:border-black px-0.5 py-1.5 text-center">
                {formatScore(sasAverages.nsAvg)}
              </td>
              <td className="border border-slate-200 print:border-black px-0.5 py-1.5 text-center text-blue-700 print:text-black">
                {raporAvg !== null ? formatScore(raporAvg) : '-'}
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
