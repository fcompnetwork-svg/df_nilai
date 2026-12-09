export type ModuleTab =
  | 'formatif'
  | 'sumatif'
  | 'sumatif-paipp'
  | 'hadir'
  | 'cover'
  | 'master';

export interface Student {
  id: string;
  name: string;
}

export interface SchoolMetadata {
  schoolName: string;
  className: string;
  semester: string;
  academicYear: string;
  subjectName: string;
  city: string;
  signDate: string;
  principalName: string;
  principalNip: string;
  teacherName: string;
  teacherNip: string;
}

export interface SumatifComponentScore {
  tes: number | null;
  nonTes: number | null;
  sikap?: number | null;
}

export interface StudentSumatifData {
  lms: SumatifComponentScore[]; // length 6 (LM 1..LM 6)
  sas: SumatifComponentScore; // Asesmen Sumatif Akhir Semester
}

export type AttendanceStatus = '' | 'H' | 'S' | 'I' | 'A';

export interface FormulaConfig {
  /** 'average' = rata-rata semua NS (LM1..6 + SAS), 'weighted' = bobot LM% + SAS% */
  raporMode: 'average' | 'weighted';
  lmWeight: number; // e.g. 60
  sasWeight: number; // e.g. 40
  /** Untuk PAI-PP: 'average' = rata-rata komponen terisi, 'weighted' = Tes/NonTes/Sikap */
  paippMode: 'average' | 'weighted';
  tesWeight: number;
  nonTesWeight: number;
  sikapWeight: number;
}

export interface AppState {
  metadata: SchoolMetadata;
  students: Student[];
  /** studentId -> array of 20 scores (TP 1..TP 20) */
  formatif: Record<string, (number | null)[]>;
  /** studentId -> Sumatif data (dipakai untuk Sumatif Umum & PAI-PP) */
  sumatif: Record<string, StudentSumatifData>;
  /** studentId -> array of 30 attendance statuses */
  hadir: Record<string, AttendanceStatus[]>;
  formula: FormulaConfig;
}

