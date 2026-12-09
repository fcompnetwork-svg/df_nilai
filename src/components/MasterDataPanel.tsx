import React, { useRef, useState } from 'react';
import { Plus, Trash2, Upload, RotateCcw, Sparkles } from 'lucide-react';
import { FormulaConfig, SchoolMetadata, Student } from '../types';
import { SUBJECT_PRESETS, isPaiPpSubject } from '../data/defaultData';
import { importStudentsFromExcel } from '../utils/excel';

interface MasterDataPanelProps {
  metadata: SchoolMetadata;
  students: Student[];
  formula: FormulaConfig;
  onUpdateMetadata: (m: SchoolMetadata) => void;
  onUpdateStudents: (students: Student[]) => void;
  onUpdateFormula: (f: FormulaConfig) => void;
  onResetAll: () => void;
}

export const MasterDataPanel: React.FC<MasterDataPanelProps> = ({
  metadata,
  students,
  formula,
  onUpdateMetadata,
  onUpdateStudents,
  onUpdateFormula,
  onResetAll,
}) => {
  const [newStudentName, setNewStudentName] = useState('');
  const [bulkText, setBulkText] = useState('');
  const [showBulk, setShowBulk] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleField = (key: keyof SchoolMetadata, value: string) => {
    onUpdateMetadata({ ...metadata, [key]: value });
  };

  const handleAddStudent = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newStudentName.trim().toUpperCase();
    if (!trimmed) return;
    onUpdateStudents([
      ...students,
      { id: `s-${Date.now()}`, name: trimmed },
    ]);
    setNewStudentName('');
  };

  const handleRemoveStudent = (id: string) => {
    onUpdateStudents(students.filter((s) => s.id !== id));
  };

  const handleRenameStudent = (id: string, name: string) => {
    onUpdateStudents(
      students.map((s) => (s.id === id ? { ...s, name } : s))
    );
  };

  const handleBulkAdd = () => {
    const lines = bulkText
      .split(/\r?\n/)
      .map((l) => l.trim().toUpperCase())
      .filter(Boolean);
    if (lines.length === 0) return;
    const imported: Student[] = lines.map((name, idx) => ({
      id: `s-${Date.now()}-${idx}`,
      name,
    }));
    onUpdateStudents(imported);
    setBulkText('');
    setShowBulk(false);
  };

  const handleExcelImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const imported = await importStudentsFromExcel(file);
      if (imported.length > 0) {
        onUpdateStudents(imported);
      }
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const paiPpActive = isPaiPpSubject(metadata.subjectName);

  return (
    <div className="space-y-6">
      {/* Identitas Sekolah & Mapel */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Identitas Sekolah, Kelas & Mata Pelajaran
            </h3>
            <p className="text-xs text-slate-500">
              Data ini otomatis digunakan pada kop dan tanda tangan di seluruh 4 dokumen.
            </p>
          </div>
          <button
            type="button"
            onClick={onResetAll}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 px-3 py-1.5 rounded-lg transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Data Default
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Nama Sekolah
            </label>
            <input
              type="text"
              value={metadata.schoolName}
              onChange={(e) => handleField('schoolName', e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Kelas
            </label>
            <input
              type="text"
              value={metadata.className}
              onChange={(e) => handleField('className', e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Semester
            </label>
            <select
              value={metadata.semester}
              onChange={(e) => handleField('semester', e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none bg-white"
            >
              <option value="1 (Satu)">1 (Satu)</option>
              <option value="2 (Dua)">2 (Dua)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Tahun Ajaran
            </label>
            <input
              type="text"
              value={metadata.academicYear}
              onChange={(e) => handleField('academicYear', e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Mata Pelajaran
            </label>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={metadata.subjectName}
                onChange={(e) => handleField('subjectName', e.target.value)}
                className="flex-1 min-w-[200px] rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
                placeholder="Nama Mata Pelajaran"
              />
              <select
                value=""
                onChange={(e) => {
                  if (e.target.value) handleField('subjectName', e.target.value);
                }}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-slate-50 text-slate-700"
              >
                <option value="">Pilih cepat mapel...</option>
                {SUBJECT_PRESETS.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
            </div>
            {paiPpActive && (
              <p className="mt-1.5 inline-flex items-center gap-1 text-xs text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                <Sparkles className="w-3 h-3" />
                Mapel PAI / Pend. Pancasila terdeteksi — format Sumatif PAI-PP (dengan kolom SIKAP) direkomendasikan.
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-4 pt-4 border-t border-slate-100">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Kepala Sekolah
            </label>
            <input
              type="text"
              value={metadata.principalName}
              onChange={(e) => handleField('principalName', e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              NIP Kepala Sekolah
            </label>
            <input
              type="text"
              value={metadata.principalNip}
              onChange={(e) => handleField('principalNip', e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Kota & Tanggal Tanda Tangan
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={metadata.city}
                onChange={(e) => handleField('city', e.target.value)}
                className="w-28 rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
                placeholder="Kota"
              />
              <input
                type="text"
                value={metadata.signDate}
                onChange={(e) => handleField('signDate', e.target.value)}
                className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
                placeholder="mis. 15 Desember 2026"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Guru Mata Pelajaran
            </label>
            <input
              type="text"
              value={metadata.teacherName}
              onChange={(e) => handleField('teacherName', e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              NIP Guru Mata Pelajaran
            </label>
            <input
              type="text"
              value={metadata.teacherNip}
              onChange={(e) => handleField('teacherNip', e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Pengaturan Rumus Nilai */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
        <h3 className="text-base font-semibold text-slate-900 mb-1">
          Pengaturan Rumus Nilai Sumatif & Rapor
        </h3>
        <p className="text-xs text-slate-500 mb-4">
          Sesuaikan bagaimana NS (Nilai Sumatif) dan Nilai Rapor dihitung otomatis.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700">
              Rumus NILAI RAPOR
            </label>
            <div className="flex gap-3 text-sm">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="radio"
                  checked={formula.raporMode === 'average'}
                  onChange={() =>
                    onUpdateFormula({ ...formula, raporMode: 'average' })
                  }
                />
                Rata-rata (LM 1–6 + SAS)
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="radio"
                  checked={formula.raporMode === 'weighted'}
                  onChange={() =>
                    onUpdateFormula({ ...formula, raporMode: 'weighted' })
                  }
                />
                Pembobotan (%)
              </label>
            </div>
            {formula.raporMode === 'weighted' && (
              <div className="flex items-center gap-3 pt-1 text-xs">
                <label className="flex items-center gap-1.5">
                  Bobot LM (%):
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={formula.lmWeight}
                    onChange={(e) =>
                      onUpdateFormula({
                        ...formula,
                        lmWeight: Number(e.target.value) || 0,
                      })
                    }
                    className="w-16 rounded border border-slate-300 px-2 py-1"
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
                      onUpdateFormula({
                        ...formula,
                        sasWeight: Number(e.target.value) || 0,
                      })
                    }
                    className="w-16 rounded border border-slate-300 px-2 py-1"
                  />
                </label>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700">
              Rumus NS Khusus PAI-PP (Tes, Non Tes, SIKAP)
            </label>
            <div className="flex gap-3 text-sm">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="radio"
                  checked={formula.paippMode === 'average'}
                  onChange={() =>
                    onUpdateFormula({ ...formula, paippMode: 'average' })
                  }
                />
                Rata-rata komponen terisi
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="radio"
                  checked={formula.paippMode === 'weighted'}
                  onChange={() =>
                    onUpdateFormula({ ...formula, paippMode: 'weighted' })
                  }
                />
                Pembobotan (%)
              </label>
            </div>
            {formula.paippMode === 'weighted' && (
              <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                <label className="flex items-center gap-1">
                  Tes:
                  <input
                    type="number"
                    value={formula.tesWeight}
                    onChange={(e) =>
                      onUpdateFormula({
                        ...formula,
                        tesWeight: Number(e.target.value) || 0,
                      })
                    }
                    className="w-14 rounded border border-slate-300 px-2 py-1"
                  />
                </label>
                <label className="flex items-center gap-1">
                  Non Tes:
                  <input
                    type="number"
                    value={formula.nonTesWeight}
                    onChange={(e) =>
                      onUpdateFormula({
                        ...formula,
                        nonTesWeight: Number(e.target.value) || 0,
                      })
                    }
                    className="w-14 rounded border border-slate-300 px-2 py-1"
                  />
                </label>
                <label className="flex items-center gap-1">
                  Sikap:
                  <input
                    type="number"
                    value={formula.sikapWeight}
                    onChange={(e) =>
                      onUpdateFormula({
                        ...formula,
                        sikapWeight: Number(e.target.value) || 0,
                      })
                    }
                    className="w-14 rounded border border-slate-300 px-2 py-1"
                  />
                </label>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Daftar Siswa */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Daftar Siswa ({students.length} siswa)
            </h3>
            <p className="text-xs text-slate-500">
              Urutan dan nama siswa di bawah akan otomatis dipakai di semua tabel nilai & daftar hadir.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleExcelImport}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-lg"
            >
              <Upload className="w-3.5 h-3.5" />
              Impor Excel/CSV
            </button>
            <button
              type="button"
              onClick={() => setShowBulk(!showBulk)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-lg"
            >
              Tempel Daftar Nama
            </button>
          </div>
        </div>

        {showBulk && (
          <div className="mb-4 p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
            <p className="text-xs text-slate-600">
              Tempel daftar nama siswa (satu nama per baris). Ini akan mengganti daftar siswa saat ini:
            </p>
            <textarea
              rows={5}
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              placeholder="AFRIZAL AL KHAFIDZI&#10;ALDI DWI NURDIANSAH&#10;..."
              className="w-full rounded-lg border border-slate-300 p-2 text-xs font-mono"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowBulk(false)}
                className="text-xs px-3 py-1.5 rounded-lg text-slate-600 hover:bg-slate-200"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleBulkAdd}
                className="text-xs px-3 py-1.5 rounded-lg bg-blue-600 text-white hover:bg-blue-700"
              >
                Terapkan Daftar
              </button>
            </div>
          </div>
        )}

        <form onSubmit={handleAddStudent} className="flex gap-2 mb-4">
          <input
            type="text"
            value={newStudentName}
            onChange={(e) => setNewStudentName(e.target.value)}
            placeholder="Tambah nama siswa baru..."
            className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white px-4 py-1.5 text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            Tambah
          </button>
        </form>

        <div className="max-h-96 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100">
          {students.map((st, idx) => (
            <div
              key={st.id}
              className="flex items-center gap-3 px-3 py-1.5 hover:bg-slate-50"
            >
              <span className="w-7 text-xs font-medium text-slate-400 text-right">
                {idx + 1}.
              </span>
              <input
                type="text"
                value={st.name}
                onChange={(e) => handleRenameStudent(st.id, e.target.value)}
                className="flex-1 text-sm bg-transparent border-0 focus:ring-0 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => handleRemoveStudent(st.id)}
                className="text-slate-400 hover:text-rose-600 p-1"
                title="Hapus siswa"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

