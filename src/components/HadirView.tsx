import React, { useState } from 'react';
import { CheckCheck, Download, FileSpreadsheet, Printer } from 'lucide-react';
import { AppState, AttendanceStatus } from '../types';
import { calcAttendanceSummary } from '../utils/calculations';
import { exportHadirExcel } from '../utils/excel';
import { downloadHadirPdf } from '../utils/pdfExport';
import { DocHeader, DocSignatureFooter } from './PrintHeaderFooter';

interface HadirViewProps {
  state: AppState;
  onChangeStatus: (
    studentId: string,
    meetingIdx: number,
    status: AttendanceStatus
  ) => void;
  onMarkAllPresent: (meetingIdx: number) => void;
}

const NEXT_STATUS: Record<AttendanceStatus, AttendanceStatus> = {
  '': 'H',
  H: 'S',
  S: 'I',
  I: 'A',
  A: '',
};

const STATUS_STYLE: Record<AttendanceStatus, string> = {
  '': 'text-slate-300',
  H: 'text-emerald-700 font-semibold bg-emerald-50/70 print:bg-white print:text-black',
  S: 'text-amber-700 font-bold bg-amber-50 print:bg-white print:text-black',
  I: 'text-sky-700 font-bold bg-sky-50 print:bg-white print:text-black',
  A: 'text-rose-700 font-bold bg-rose-50 print:bg-white print:text-black',
};

export const HadirView: React.FC<HadirViewProps> = ({
  state,
  onChangeStatus,
  onMarkAllPresent,
}) => {
  const { metadata, students, hadir } = state;
  const [selectedMeeting, setSelectedMeeting] = useState(0);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-4">
      <style>{`@media print { @page { size: A4 landscape; margin: 8mm; } }`}</style>

      {/* Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Daftar Hadir Pembelajaran (Pertemuan 1 – 30)
          </h2>
          <p className="text-xs text-slate-500">
            Klik sel untuk ganti status (H → S → I → A → Kosong) atau tekan
            tombol H/S/I/A pada keyboard.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1">
            <span className="text-xs text-slate-600">Pertemuan:</span>
            <select
              value={selectedMeeting}
              onChange={(e) => setSelectedMeeting(Number(e.target.value))}
              className="text-xs font-medium bg-transparent focus:outline-none"
            >
              {Array.from({ length: 30 }, (_, i) => (
                <option key={i} value={i}>
                  Ke-{i + 1}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => onMarkAllPresent(selectedMeeting)}
              className="inline-flex items-center gap-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white px-2 py-1 text-[11px] font-medium"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              Hadirkan Semua
            </button>
          </div>

          <button
            type="button"
            onClick={() => exportHadirExcel(state)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 px-3 py-1.5 text-xs font-medium transition-colors"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Export Excel
          </button>
          <button
            type="button"
            onClick={() => downloadHadirPdf(state)}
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
      <div className="print-container bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <div className="hidden print:block">
          <DocHeader
            title="DAFTAR HADIR PEMBELAJARAN"
            metadata={metadata}
            variant="hadir"
          />
        </div>

        <table className="print-table w-full border-collapse border border-slate-200 print:border-black text-[11px] rounded-lg overflow-hidden">
          <thead>
            <tr className="bg-[#0f172a] text-white print:bg-white print:text-black">
              <th
                rowSpan={2}
                className="sticky left-0 z-20 bg-[#0f172a] print:static print:bg-white border border-slate-700 print:border-black px-2 py-2 text-center w-9 font-semibold"
              >
                NO
              </th>
              <th
                rowSpan={2}
                className="sticky left-9 z-20 bg-[#0f172a] print:static print:bg-white border border-slate-700 print:border-black px-3 py-2 text-left min-w-[180px] font-semibold"
              >
                NAMA
              </th>
              <th
                colSpan={30}
                className="border border-slate-700 print:border-black px-1 py-1.5 text-center font-bold bg-[#162a56] print:bg-white"
              >
                PERTEMUAN KE-
              </th>
              <th
                colSpan={3}
                className="border border-slate-700 print:border-black px-1 py-1.5 text-center font-bold bg-[#162a56] print:bg-white"
              >
                JUMLAH
              </th>
            </tr>
            <tr className="bg-[#1e293b] text-slate-100 print:bg-white print:text-black">
              {Array.from({ length: 30 }, (_, i) => (
                <th
                  key={i}
                  className="border border-slate-700 print:border-black px-0.5 py-1 text-center w-7 font-semibold"
                >
                  {i + 1}
                </th>
              ))}
              <th className="border border-slate-700 print:border-black px-1.5 py-1 text-center w-7 bg-amber-900/40 print:bg-white">
                S
              </th>
              <th className="border border-slate-700 print:border-black px-1.5 py-1 text-center w-7 bg-sky-900/40 print:bg-white">
                I
              </th>
              <th className="border border-slate-700 print:border-black px-1.5 py-1 text-center w-7 bg-rose-900/40 print:bg-white">
                A
              </th>
            </tr>
          </thead>

          <tbody>
            {students.map((st, idx) => {
              const row = hadir[st.id] ?? Array(30).fill('');
              const sum = calcAttendanceSummary(row);

              return (
                <tr key={st.id} className="group hover:bg-blue-50/30">
                  <td className="sticky left-0 z-10 bg-white group-hover:bg-blue-50/30 print:static print:bg-white border border-slate-200 print:border-black px-1 py-1 text-center text-slate-600 print:text-black">
                    {idx + 1}
                  </td>
                  <td className="sticky left-9 z-10 bg-white group-hover:bg-blue-50/30 print:static print:bg-white border border-slate-200 print:border-black px-2.5 py-1 font-medium text-slate-800 print:text-black whitespace-nowrap">
                    {st.name}
                  </td>
                  {Array.from({ length: 30 }, (_, mIdx) => {
                    const status = row[mIdx] ?? '';
                    return (
                      <td
                        key={mIdx}
                        className={`border border-slate-200 print:border-black p-0 text-center ${STATUS_STYLE[status]}`}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            onChangeStatus(st.id, mIdx, NEXT_STATUS[status])
                          }
                          onKeyDown={(e) => {
                            const k = e.key.toUpperCase();
                            if (k === 'H' || k === 'S' || k === 'I' || k === 'A') {
                              e.preventDefault();
                              onChangeStatus(
                                st.id,
                                mIdx,
                                k as AttendanceStatus
                              );
                            } else if (
                              e.key === 'Backspace' ||
                              e.key === 'Delete'
                            ) {
                              e.preventDefault();
                              onChangeStatus(st.id, mIdx, '');
                            }
                          }}
                          className="w-full h-7 text-center text-[11px] focus:outline-none focus:ring-1 focus:ring-inset focus:ring-blue-500 cursor-pointer"
                          title={`Pertemuan ${mIdx + 1}: ${status || 'Kosong'}`}
                        >
                          {status === 'H' ? '•' : status}
                        </button>
                      </td>
                    );
                  })}
                  <td className="border border-slate-200 print:border-black px-1 py-1 text-center font-semibold text-amber-700 print:text-black">
                    {sum.S || ''}
                  </td>
                  <td className="border border-slate-200 print:border-black px-1 py-1 text-center font-semibold text-sky-700 print:text-black">
                    {sum.I || ''}
                  </td>
                  <td className="border border-slate-200 print:border-black px-1 py-1 text-center font-semibold text-rose-700 print:text-black">
                    {sum.A || ''}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div className="no-print mt-3 text-xs text-slate-500 flex flex-wrap gap-4">
          <span className="font-medium text-slate-600">Keterangan:</span>
          <span className="text-emerald-700 font-medium">• (H) = Hadir</span>
          <span className="text-amber-700 font-medium">S = Sakit</span>
          <span className="text-sky-700 font-medium">I = Izin</span>
          <span className="text-rose-700 font-medium">A = Alpa</span>
        </div>

        <div className="hidden print:block">
          <DocSignatureFooter metadata={metadata} />
        </div>
      </div>
    </div>
  );
};
