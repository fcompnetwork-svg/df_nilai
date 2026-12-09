import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import fs from 'fs';
import path from 'path';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'df_nilai.db');
export const db = new Database(DB_PATH);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initDb() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS school_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      school_name TEXT NOT NULL,
      semester TEXT NOT NULL,
      academic_year TEXT NOT NULL,
      city TEXT NOT NULL,
      sign_date TEXT NOT NULL DEFAULT '',
      principal_name TEXT NOT NULL,
      principal_nip TEXT NOT NULL,
      formula_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS subjects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      is_paipp INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS classes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE
    );

    CREATE TABLE IF NOT EXISTS students (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      class_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('admin', 'guru')),
      full_name TEXT NOT NULL,
      nip TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS teacher_assignments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      subject_id INTEGER NOT NULL,
      class_id INTEGER NOT NULL,
      UNIQUE(user_id, subject_id, class_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
      FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS scores_formatif (
      student_id INTEGER NOT NULL,
      subject_id INTEGER NOT NULL,
      tp_index INTEGER NOT NULL CHECK (tp_index BETWEEN 0 AND 19),
      score REAL,
      PRIMARY KEY (student_id, subject_id, tp_index),
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
      FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS scores_sumatif (
      student_id INTEGER NOT NULL,
      subject_id INTEGER NOT NULL,
      scope TEXT NOT NULL CHECK (scope IN ('LM1','LM2','LM3','LM4','LM5','LM6','SAS')),
      tes REAL,
      non_tes REAL,
      sikap REAL,
      PRIMARY KEY (student_id, subject_id, scope),
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
      FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS attendance (
      student_id INTEGER NOT NULL,
      subject_id INTEGER NOT NULL,
      meeting_index INTEGER NOT NULL CHECK (meeting_index BETWEEN 0 AND 29),
      status TEXT NOT NULL DEFAULT '',
      PRIMARY KEY (student_id, subject_id, meeting_index),
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
      FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
    );
  `);

  // Safe migration: add formula_json column to users if missing
  const userCols = db.prepare('PRAGMA table_info(users)').all() as { name: string }[];
  if (!userCols.some((c) => c.name === 'formula_json')) {
    db.exec("ALTER TABLE users ADD COLUMN formula_json TEXT NOT NULL DEFAULT ''");
  }

  seedInitialData();
}

function seedInitialData() {
  const userCount = (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c;
  if (userCount > 0) return;

  const defaultFormula = JSON.stringify({
    raporMode: 'average',
    lmWeight: 60,
    sasWeight: 40,
    paippMode: 'average',
    tesWeight: 40,
    nonTesWeight: 40,
    sikapWeight: 20,
  });

  db.prepare(`
    INSERT INTO school_settings (
      id, school_name, semester, academic_year, city, sign_date,
      principal_name, principal_nip, formula_json
    ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    'SMP Negeri 1 Sampang',
    '1 (Satu)',
    '2026/2027',
    'Sampang',
    '',
    'Drs. DIRWANTO',
    '19670512 199512 1 002',
    defaultFormula
  );

  const insertSubj = db.prepare('INSERT INTO subjects (name, is_paipp) VALUES (?, ?)');
  const penjasId = insertSubj.run('PENJASORKES', 0).lastInsertRowid as number;
  insertSubj.run('PAI', 1);
  insertSubj.run('PENDIDIKAN PANCASILA', 1);
  insertSubj.run('BAHASA INDONESIA', 0);
  insertSubj.run('MATEMATIKA', 0);
  insertSubj.run('IPA', 0);
  insertSubj.run('IPS', 0);
  insertSubj.run('BAHASA INGGRIS', 0);

  const classId = (db.prepare('INSERT INTO classes (name) VALUES (?)').run('IX D')).lastInsertRowid as number;

  const defaultStudents = [
    'AFRIZAL AL KHAFIDZI',
    'ALDI DWI NURDIANSAH',
    "ALFIN MA'RUF",
    'ALIF NUR ROHMAN',
    'ANDINA NARESWARI',
    'ATARAYHAN KHOIRUNIZAM',
    'AUDREY NAURA ISMAWARDANI',
    'AZHAR SIDDIQ MAHENDRA',
    'BAGUS RIZKY RAMADAN',
    'CANTIKA JUAN ASY SYIFA',
    'DESTRIANA PUTRI SHALSABILA',
    'ERRICA MAYLITA ANDIENI',
    'FARKHAN RASHIK BAHY KAISAN',
    'GEIVAN KHAIRIL PAZHA',
    'GHALIAH MUTIAWATI',
    'HESTI MAESA PUTRI',
    'ILYAS ROYANA',
    'KHAIRUNNISA NURUL JANNAH',
    'MAHMUD NIZAM ARRAHMAN',
    'MARWAH ZHAFANA PUTRI',
    'MIFTAKHUL ZANNAH',
    'MUHAMAD ESEL PIRDAUS',
    'MUTIARA LATHIIFA',
    'NABIL TRISIANINGRUM',
    'NAIFATU SYIFA',
    'NIKMAH DWI FELISHA',
    'UHA EKA GASTON GANZALY',
    'UMI HANNI',
    'VIVIA ANINDYA',
    'WARDAH ZAKIYATUS SYIFA',
    'WIDYA RAHAYU NINGSIH',
    'ZUHDI GHUFRON ASSIBCHIY',
  ];

  const insertStudent = db.prepare(
    'INSERT INTO students (class_id, name, sort_order) VALUES (?, ?, ?)'
  );
  const insertStudentsTx = db.transaction((names: string[]) => {
    names.forEach((name, idx) => insertStudent.run(classId, name, idx + 1));
  });
  insertStudentsTx(defaultStudents);

  const adminHash = bcrypt.hashSync('admin123', 10);
  const guruHash = bcrypt.hashSync('guru123', 10);

  const insertUser = db.prepare(
    'INSERT INTO users (username, password_hash, role, full_name, nip) VALUES (?, ?, ?, ?, ?)'
  );
  insertUser.run('admin', adminHash, 'admin', 'Administrator', '');
  const guruId = insertUser.run('idris', guruHash, 'guru', 'IDRIS, S.Pd.', '196909151997021005').lastInsertRowid as number;

  db.prepare(
    'INSERT INTO teacher_assignments (user_id, subject_id, class_id) VALUES (?, ?, ?)'
  ).run(guruId, penjasId, classId);
}

