import * as XLSX from 'xlsx';
import { AppState, Student } from '../types';
import {
  averageNumbers,
  calcAttendanceSummary,
  calcFormatifColAvg,
  calcNilaiRapor,
  calcSumatifNS,
  formatScore,
} from './calculations';

export function exportFormatifExcel(state: AppState) {
  const { metadata, students, formatif } = state;
  const allTpIndices = Array.from({ length: 20 }, (_, i) => i);

  const header = [
    'No',
    'NAMA SISWA',
    ...allTpIndices.map((i) => `TP ${i + 1}`),
    'Rata-rata Siswa',
  ];
  const rows = students.map((st, idx) => {
    const vals = allTpIndices.map((tpIdx) => formatif[st.id]?.[tpIdx] ?? null);
    const avg = averageNumbers(vals);
    return [
      idx + 1,
      st.name,
      ...vals.map((v) => v ?? ''),
      avg !== null ? Number(avg.toFixed(1)) : '',
    ];
  });
  const colAvgs = allTpIndices.map((tpIdx) =>
    calcFormatifColAvg(students, formatif, tpIdx)
  );
  const overallAvg = averageNumbers(colAvgs);
  const avgRow = [
    '',
    'RATA-RATA',
    ...colAvgs.map((avg) => (avg !== null ? Number(avg.toFixed(1)) : '')),
    overallAvg !== null ? Number(overallAvg.toFixed(1)) : '',
  ];

  const ws = XLSX.utils.aoa_to_sheet([
    [`DAFTAR NILAI ASESMEN FORMATIF - ${metadata.subjectName}`],
    [`${metadata.schoolName} | Kelas: ${metadata.className} | Semester: ${metadata.semester} | TA: ${metadata.academicYear}`],
    [],
    header,
    ...rows,
    avgRow,
  ]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Formatif');
  XLSX.writeFile(wb, `Daftar_Nilai_Formatif_${metadata.className}_${metadata.subjectName}.xlsx`);
}

export function exportSumatifExcel(state: AppState, includeSikap: boolean) {
  const { metadata, students, sumatif, formula } = state;
  const subCols = includeSikap ? ['Tes', 'Non Tes', 'SIKAP'] : ['Tes', 'Non Tes'];
  const header: string[] = ['No', 'NAMA SISWA'];
  for (let i = 1; i <= 6; i++) {
    subCols.forEach((c) => header.push(`LM${i} ${c}`));
    header.push(`NS ${i}`);
  }
  subCols.forEach((c) => header.push(`SAS ${c}`));
  header.push('NS SAS', 'NILAI RAPOR');

  const rows = students.map((st, idx) => {
    const d = sumatif[st.id];
    const row: (string | number)[] = [idx + 1, st.name];
    for (let i = 0; i < 6; i++) {
      const lm = d?.lms[i] ?? { tes: null, nonTes: null, sikap: null };
      row.push(lm.tes ?? '');
      row.push(lm.nonTes ?? '');
      if (includeSikap) row.push(lm.sikap ?? '');
      const ns = calcSumatifNS(lm, includeSikap, formula);
      row.push(ns !== null ? Number(formatScore(ns)) : '');
    }
    const sas = d?.sas ?? { tes: null, nonTes: null, sikap: null };
    row.push(sas.tes ?? '');
    row.push(sas.nonTes ?? '');
    if (includeSikap) row.push(sas.sikap ?? '');
    const sasNs = calcSumatifNS(sas, includeSikap, formula);
    row.push(sasNs !== null ? Number(formatScore(sasNs)) : '');
    const rapor = calcNilaiRapor(d, includeSikap, formula);
    row.push(rapor !== null ? Number(formatScore(rapor)) : '');
    return row;
  });

  const label = includeSikap ? 'Sumatif_PAI_PP' : 'Sumatif';
  const ws = XLSX.utils.aoa_to_sheet([
    [`DAFTAR NILAI ASESMEN SUMATIF LINGKUP MATERI - ${metadata.subjectName}`],
    [`${metadata.schoolName} | Kelas: ${metadata.className} | Semester: ${metadata.semester} | TA: ${metadata.academicYear}`],
    [],
    header,
    ...rows,
  ]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, label);
  XLSX.writeFile(wb, `Daftar_Nilai_${label}_${metadata.className}_${metadata.subjectName}.xlsx`);
}

export function exportHadirExcel(state: AppState) {
  const { metadata, students, hadir } = state;
  const header = [
    'NO',
    'NAMA',
    ...Array.from({ length: 30 }, (_, i) => `${i + 1}`),
    'S',
    'I',
    'A',
  ];
  const rows = students.map((st, idx) => {
    const arr = hadir[st.id] ?? Array(30).fill('');
    const sum = calcAttendanceSummary(arr);
    return [idx + 1, st.name, ...arr, sum.S, sum.I, sum.A];
  });

  const ws = XLSX.utils.aoa_to_sheet([
    [`DAFTAR HADIR PEMBELAJARAN SEMESTER ${metadata.semester}`],
    [`${metadata.schoolName} | TA: ${metadata.academicYear} | Kelas: ${metadata.className} | Mapel: ${metadata.subjectName}`],
    [],
    header,
    ...rows,
  ]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Daftar_Hadir');
  XLSX.writeFile(wb, `Daftar_Hadir_${metadata.className}_${metadata.subjectName}.xlsx`);
}

export async function importStudentsFromExcel(file: File): Promise<Student[]> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<(string | number)[]>(sheet, { header: 1 });
  const names: string[] = [];

  for (const row of rows) {
    if (!row || row.length === 0) continue;
    // Try column 1 (index 1) if index 0 is a number, else index 0
    const first = String(row[0] ?? '').trim();
    const second = String(row[1] ?? '').trim();
    const candidate = /^\d+$/.test(first) && second ? second : first;
    const upper = candidate.toUpperCase();
    if (
      !candidate ||
      upper === 'NO' ||
      upper === 'NAMA' ||
      upper === 'NAMA SISWA' ||
      upper.startsWith('DAFTAR ') ||
      upper.startsWith('SMP ')
    ) {
      continue;
    }
    names.push(candidate);
  }

  return names.map((name, idx) => ({
    id: `s-${Date.now()}-${idx + 1}`,
    name,
  }));
}

export function downloadStudentTemplateExcel() {
  const ws = XLSX.utils.aoa_to_sheet([
    ['No', 'NAMA SISWA'],
    [1, 'AFRIZAL AL KHAFIDZI'],
    [2, 'ALDI DWI NURDIANSAH'],
  ]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Template_Siswa');
  XLSX.writeFile(wb, 'Template_Impor_Siswa.xlsx');
}

export interface ImportedTeacherRow {
  username: string;
  password: string;
  fullName: string;
  nip: string;
  assignmentsText: string;
}

export function downloadTeacherTemplateExcel() {
  const ws = XLSX.utils.aoa_to_sheet([
    ['Username', 'Password', 'Nama Lengkap', 'NIP', 'Penugasan (Kelas:Mapel)'],
    ['budi', 'guru123', 'Budi Santoso, S.Pd.', '198001012005011001', 'IX D:MATEMATIKA'],
    ['siti', 'guru123', 'Siti Aminah, S.Pd.I.', '198505052010012002', 'IX D:PAI; IX A:PAI'],
  ]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Template_Guru');
  XLSX.writeFile(wb, 'Template_Impor_Guru.xlsx');
}

export async function importTeachersFromExcel(file: File): Promise<ImportedTeacherRow[]> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<(string | number)[]>(sheet, { header: 1 });
  const result: ImportedTeacherRow[] = [];

  for (const row of rows) {
    if (!row || row.length === 0) continue;
    const username = String(row[0] ?? '').trim();
    const password = String(row[1] ?? '').trim();
    const fullName = String(row[2] ?? '').trim();
    const nip = String(row[3] ?? '').trim();
    const assignmentsText = String(row[4] ?? '').trim();

    if (
      !username ||
      username.toUpperCase() === 'USERNAME' ||
      !fullName ||
      fullName.toUpperCase() === 'NAMA LENGKAP'
    ) {
      continue;
    }

    result.push({
      username,
      password: password || 'guru123',
      fullName,
      nip,
      assignmentsText,
    });
  }

  return result;
}

