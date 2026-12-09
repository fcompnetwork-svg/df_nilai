import express, { NextFunction, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import path from 'path';
import fs from 'fs';
import { db, initDb } from './db';

initDb();

const app = express();
app.use(express.json({ limit: '5mb' }));

const PORT = Number(process.env.PORT || 1040);
const JWT_SECRET = process.env.JWT_SECRET || 'df-nilai-smpn1-sampang-secret-2026';

interface AuthUser {
  id: number;
  username: string;
  role: 'admin' | 'guru';
  fullName: string;
  nip: string;
}

interface AuthedRequest extends Request {
  user?: AuthUser;
}

function authMiddleware(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Silakan login terlebih dahulu.' });
  }
  const token = header.slice(7);
  try {
    const payload = jwt.verify(token, JWT_SECRET) as AuthUser;
    const row = db
      .prepare('SELECT id, username, role, full_name as fullName, nip FROM users WHERE id = ?')
      .get(payload.id) as AuthUser | undefined;
    if (!row) {
      return res.status(401).json({ error: 'Akun tidak ditemukan.' });
    }
    req.user = row;
    next();
  } catch {
    return res.status(401).json({ error: 'Sesi telah berakhir, silakan login ulang.' });
  }
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Akses khusus Admin.' });
  }
  next();
}

function getAssignmentsForUser(user: AuthUser) {
  if (user.role === 'admin') {
    // Admin can access all (subject, class) combinations
    return db
      .prepare(`
        SELECT s.id as subjectId, s.name as subjectName, s.is_paipp as isPaipp,
               c.id as classId, c.name as className
        FROM classes c
        CROSS JOIN subjects s
        ORDER BY c.name, s.name
      `)
      .all();
  }
  return db
    .prepare(`
      SELECT ta.id, s.id as subjectId, s.name as subjectName, s.is_paipp as isPaipp,
             c.id as classId, c.name as className
      FROM teacher_assignments ta
      JOIN subjects s ON s.id = ta.subject_id
      JOIN classes c ON c.id = ta.class_id
      WHERE ta.user_id = ?
      ORDER BY c.name, s.name
    `)
    .all(user.id);
}

function canAccessClassSubject(user: AuthUser, classId: number, subjectId: number): boolean {
  if (user.role === 'admin') return true;
  const row = db
    .prepare(
      'SELECT 1 FROM teacher_assignments WHERE user_id = ? AND class_id = ? AND subject_id = ?'
    )
    .get(user.id, classId, subjectId);
  return Boolean(row);
}

// --- AUTH ROUTES ---
app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body ?? {};
  if (!username || !password) {
    return res.status(400).json({ error: 'Username dan password wajib diisi.' });
  }
  const row = db
    .prepare(
      'SELECT id, username, password_hash, role, full_name as fullName, nip FROM users WHERE username = ?'
    )
    .get(String(username).trim()) as
    | (AuthUser & { password_hash: string })
    | undefined;

  if (!row || !bcrypt.compareSync(String(password), row.password_hash)) {
    return res.status(401).json({ error: 'Username atau password salah.' });
  }

  const user: AuthUser = {
    id: row.id,
    username: row.username,
    role: row.role,
    fullName: row.fullName,
    nip: row.nip,
  };
  const token = jwt.sign(user, JWT_SECRET, { expiresIn: '7d' });
  const assignments = getAssignmentsForUser(user);

  res.json({ token, user, assignments });
});

app.get('/api/auth/me', authMiddleware, (req: AuthedRequest, res) => {
  const user = req.user!;
  const assignments = getAssignmentsForUser(user);
  res.json({ user, assignments });
});

app.post('/api/auth/change-password', authMiddleware, (req: AuthedRequest, res) => {
  const { currentPassword, newPassword } = req.body ?? {};
  if (!currentPassword || !newPassword || String(newPassword).length < 4) {
    return res.status(400).json({ error: 'Password baru minimal 4 karakter.' });
  }
  const row = db
    .prepare('SELECT password_hash FROM users WHERE id = ?')
    .get(req.user!.id) as { password_hash: string } | undefined;
  if (!row || !bcrypt.compareSync(String(currentPassword), row.password_hash)) {
    return res.status(400).json({ error: 'Password lama tidak sesuai.' });
  }
  const hash = bcrypt.hashSync(String(newPassword), 10);
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hash, req.user!.id);
  res.json({ ok: true });
});

// --- ADMIN MASTER DATA ROUTES ---
app.get('/api/admin/overview', authMiddleware, requireAdmin, (_req, res) => {
  const settingsRow = db.prepare('SELECT * FROM school_settings WHERE id = 1').get() as Record<string, string>;
  const settings = {
    schoolName: settingsRow.school_name,
    semester: settingsRow.semester,
    academicYear: settingsRow.academic_year,
    city: settingsRow.city,
    signDate: settingsRow.sign_date,
    principalName: settingsRow.principal_name,
    principalNip: settingsRow.principal_nip,
    formula: JSON.parse(settingsRow.formula_json),
  };

  const subjects = db
    .prepare('SELECT id, name, is_paipp as isPaipp FROM subjects ORDER BY name')
    .all();

  const classes = db
    .prepare(`
      SELECT c.id, c.name, COUNT(s.id) as studentCount
      FROM classes c
      LEFT JOIN students s ON s.class_id = c.id
      GROUP BY c.id
      ORDER BY c.name
    `)
    .all();

  const teachers = db
    .prepare(`
      SELECT id, username, full_name as fullName, nip
      FROM users
      WHERE role = 'guru'
      ORDER BY full_name
    `)
    .all() as { id: number; username: string; fullName: string; nip: string }[];

  const assignmentStmt = db.prepare(`
    SELECT ta.id, ta.subject_id as subjectId, s.name as subjectName,
           ta.class_id as classId, c.name as className
    FROM teacher_assignments ta
    JOIN subjects s ON s.id = ta.subject_id
    JOIN classes c ON c.id = ta.class_id
    WHERE ta.user_id = ?
    ORDER BY c.name, s.name
  `);

  const teachersWithAssignments = teachers.map((t) => ({
    ...t,
    assignments: assignmentStmt.all(t.id),
  }));

  res.json({ settings, subjects, classes, teachers: teachersWithAssignments });
});

app.put('/api/admin/settings', authMiddleware, requireAdmin, (req, res) => {
  const {
    schoolName,
    semester,
    academicYear,
    city,
    signDate,
    principalName,
    principalNip,
    formula,
  } = req.body ?? {};
  db.prepare(`
    UPDATE school_settings
    SET school_name = ?, semester = ?, academic_year = ?, city = ?, sign_date = ?,
        principal_name = ?, principal_nip = ?, formula_json = ?
    WHERE id = 1
  `).run(
    schoolName ?? '',
    semester ?? '1 (Satu)',
    academicYear ?? '',
    city ?? '',
    signDate ?? '',
    principalName ?? '',
    principalNip ?? '',
    JSON.stringify(formula ?? {})
  );
  res.json({ ok: true });
});

// Subjects CRUD
app.post('/api/admin/subjects', authMiddleware, requireAdmin, (req, res) => {
  const name = String(req.body?.name ?? '').trim().toUpperCase();
  const isPaipp = req.body?.isPaipp ? 1 : 0;
  if (!name) return res.status(400).json({ error: 'Nama mapel wajib diisi.' });
  try {
    const info = db.prepare('INSERT INTO subjects (name, is_paipp) VALUES (?, ?)').run(name, isPaipp);
    res.json({ id: info.lastInsertRowid, name, isPaipp });
  } catch {
    res.status(400).json({ error: 'Nama mapel sudah ada.' });
  }
});

app.put('/api/admin/subjects/:id', authMiddleware, requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const name = String(req.body?.name ?? '').trim().toUpperCase();
  const isPaipp = req.body?.isPaipp ? 1 : 0;
  if (!name) return res.status(400).json({ error: 'Nama mapel wajib diisi.' });
  try {
    db.prepare('UPDATE subjects SET name = ?, is_paipp = ? WHERE id = ?').run(name, isPaipp, id);
    res.json({ ok: true });
  } catch {
    res.status(400).json({ error: 'Gagal mengubah mapel (nama mungkin duplikat).' });
  }
});

app.delete('/api/admin/subjects/:id', authMiddleware, requireAdmin, (req, res) => {
  db.prepare('DELETE FROM subjects WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// Classes & Students CRUD
app.post('/api/admin/classes', authMiddleware, requireAdmin, (req, res) => {
  const name = String(req.body?.name ?? '').trim().toUpperCase();
  if (!name) return res.status(400).json({ error: 'Nama kelas wajib diisi.' });
  try {
    const info = db.prepare('INSERT INTO classes (name) VALUES (?)').run(name);
    res.json({ id: info.lastInsertRowid, name });
  } catch {
    res.status(400).json({ error: 'Nama kelas sudah ada.' });
  }
});

app.put('/api/admin/classes/:id', authMiddleware, requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const name = String(req.body?.name ?? '').trim().toUpperCase();
  if (!name) return res.status(400).json({ error: 'Nama kelas wajib diisi.' });
  try {
    db.prepare('UPDATE classes SET name = ? WHERE id = ?').run(name, id);
    res.json({ ok: true });
  } catch {
    res.status(400).json({ error: 'Nama kelas sudah ada.' });
  }
});

app.delete('/api/admin/classes/:id', authMiddleware, requireAdmin, (req, res) => {
  db.prepare('DELETE FROM classes WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

app.get('/api/admin/classes/:id/students', authMiddleware, requireAdmin, (req, res) => {
  const students = db
    .prepare('SELECT id, name, sort_order as sortOrder FROM students WHERE class_id = ? ORDER BY sort_order, id')
    .all(Number(req.params.id));
  res.json({ students });
});

app.put('/api/admin/classes/:id/students', authMiddleware, requireAdmin, (req, res) => {
  const classId = Number(req.params.id);
  const incoming = Array.isArray(req.body?.students) ? req.body.students : [];

  const syncTx = db.transaction(() => {
    const existingRows = db
      .prepare('SELECT id FROM students WHERE class_id = ?')
      .all(classId) as { id: number }[];
    const existingIds = new Set(existingRows.map((r) => r.id));
    const keepIds = new Set<number>();

    const updateStmt = db.prepare(
      'UPDATE students SET name = ?, sort_order = ? WHERE id = ? AND class_id = ?'
    );
    const insertStmt = db.prepare(
      'INSERT INTO students (class_id, name, sort_order) VALUES (?, ?, ?)'
    );

    incoming.forEach((item: { id?: number | string; name: string }, idx: number) => {
      const cleanName = String(item.name ?? '').trim().toUpperCase();
      if (!cleanName) return;
      const numericId = typeof item.id === 'number' ? item.id : Number(item.id);
      if (Number.isInteger(numericId) && existingIds.has(numericId)) {
        updateStmt.run(cleanName, idx + 1, numericId, classId);
        keepIds.add(numericId);
      } else {
        const info = insertStmt.run(classId, cleanName, idx + 1);
        keepIds.add(Number(info.lastInsertRowid));
      }
    });

    const delStmt = db.prepare('DELETE FROM students WHERE id = ? AND class_id = ?');
    for (const oldId of existingIds) {
      if (!keepIds.has(oldId)) {
        delStmt.run(oldId, classId);
      }
    }
  });

  syncTx();
  const students = db
    .prepare('SELECT id, name, sort_order as sortOrder FROM students WHERE class_id = ? ORDER BY sort_order, id')
    .all(classId);
  res.json({ students });
});

// Teachers CRUD
app.post('/api/admin/teachers', authMiddleware, requireAdmin, (req, res) => {
  const username = String(req.body?.username ?? '').trim();
  const password = String(req.body?.password ?? '');
  const fullName = String(req.body?.fullName ?? '').trim();
  const nip = String(req.body?.nip ?? '').trim();
  const assignments = Array.isArray(req.body?.assignments) ? req.body.assignments : [];

  if (!username || !password || !fullName) {
    return res.status(400).json({ error: 'Username, password, dan nama guru wajib diisi.' });
  }

  try {
    const hash = bcrypt.hashSync(password, 10);
    const createTx = db.transaction(() => {
      const info = db
        .prepare(
          "INSERT INTO users (username, password_hash, role, full_name, nip) VALUES (?, ?, 'guru', ?, ?)"
        )
        .run(username, hash, fullName, nip);
      const userId = Number(info.lastInsertRowid);
      const insAssign = db.prepare(
        'INSERT OR IGNORE INTO teacher_assignments (user_id, subject_id, class_id) VALUES (?, ?, ?)'
      );
      for (const a of assignments) {
        if (a.subjectId && a.classId) {
          insAssign.run(userId, Number(a.subjectId), Number(a.classId));
        }
      }
      return userId;
    });
    const userId = createTx();
    res.json({ id: userId });
  } catch {
    res.status(400).json({ error: 'Username sudah digunakan.' });
  }
});

app.put('/api/admin/teachers/:id', authMiddleware, requireAdmin, (req, res) => {
  const userId = Number(req.params.id);
  const username = String(req.body?.username ?? '').trim();
  const password = String(req.body?.password ?? '');
  const fullName = String(req.body?.fullName ?? '').trim();
  const nip = String(req.body?.nip ?? '').trim();
  const assignments = Array.isArray(req.body?.assignments) ? req.body.assignments : [];

  if (!username || !fullName) {
    return res.status(400).json({ error: 'Username dan nama guru wajib diisi.' });
  }

  try {
    const updateTx = db.transaction(() => {
      if (password) {
        const hash = bcrypt.hashSync(password, 10);
        db.prepare(
          "UPDATE users SET username = ?, password_hash = ?, full_name = ?, nip = ? WHERE id = ? AND role = 'guru'"
        ).run(username, hash, fullName, nip, userId);
      } else {
        db.prepare(
          "UPDATE users SET username = ?, full_name = ?, nip = ? WHERE id = ? AND role = 'guru'"
        ).run(username, fullName, nip, userId);
      }

      db.prepare('DELETE FROM teacher_assignments WHERE user_id = ?').run(userId);
      const insAssign = db.prepare(
        'INSERT OR IGNORE INTO teacher_assignments (user_id, subject_id, class_id) VALUES (?, ?, ?)'
      );
      for (const a of assignments) {
        if (a.subjectId && a.classId) {
          insAssign.run(userId, Number(a.subjectId), Number(a.classId));
        }
      }
    });
    updateTx();
    res.json({ ok: true });
  } catch {
    res.status(400).json({ error: 'Gagal memperbarui guru (username mungkin duplikat).' });
  }
});

app.delete('/api/admin/teachers/:id', authMiddleware, requireAdmin, (req, res) => {
  db.prepare("DELETE FROM users WHERE id = ? AND role = 'guru'").run(Number(req.params.id));
  res.json({ ok: true });
});

app.put('/api/admin/teachers/:id/assignments', authMiddleware, requireAdmin, (req, res) => {
  const userId = Number(req.params.id);
  const assignments = Array.isArray(req.body?.assignments) ? req.body.assignments : [];

  const tx = db.transaction(() => {
    db.prepare('DELETE FROM teacher_assignments WHERE user_id = ?').run(userId);
    const ins = db.prepare(
      'INSERT OR IGNORE INTO teacher_assignments (user_id, subject_id, class_id) VALUES (?, ?, ?)'
    );
    for (const a of assignments) {
      if (a.subjectId && a.classId) {
        ins.run(userId, Number(a.subjectId), Number(a.classId));
      }
    }
  });
  tx();
  res.json({ ok: true });
});

app.post('/api/admin/teachers/import', authMiddleware, requireAdmin, (req, res) => {
  const rows = Array.isArray(req.body?.teachers) ? req.body.teachers : [];
  if (rows.length === 0) {
    return res.status(400).json({ error: 'Tidak ada data guru untuk diimpor.' });
  }

  let created = 0;
  let updated = 0;

  const findUser = db.prepare('SELECT id, role FROM users WHERE username = ?');
  const insertUser = db.prepare(
    "INSERT INTO users (username, password_hash, role, full_name, nip) VALUES (?, ?, 'guru', ?, ?)"
  );
  const updateUser = db.prepare(
    "UPDATE users SET full_name = ?, nip = ? WHERE id = ? AND role = 'guru'"
  );
  const updateUserWithPass = db.prepare(
    "UPDATE users SET password_hash = ?, full_name = ?, nip = ? WHERE id = ? AND role = 'guru'"
  );
  const findClass = db.prepare('SELECT id FROM classes WHERE UPPER(name) = UPPER(?)');
  const insertClass = db.prepare('INSERT INTO classes (name) VALUES (?)');
  const findSubject = db.prepare('SELECT id FROM subjects WHERE UPPER(name) = UPPER(?)');
  const insertSubject = db.prepare('INSERT INTO subjects (name, is_paipp) VALUES (?, ?)');
  const insertAssign = db.prepare(
    'INSERT OR IGNORE INTO teacher_assignments (user_id, subject_id, class_id) VALUES (?, ?, ?)'
  );

  const tx = db.transaction(() => {
    for (const r of rows) {
      const username = String(r.username ?? '').trim();
      const fullName = String(r.fullName ?? '').trim();
      const password = String(r.password ?? '').trim();
      const nip = String(r.nip ?? '').trim();
      const assignmentsText = String(r.assignmentsText ?? '').trim();
      if (!username || !fullName) continue;

      const existing = findUser.get(username) as { id: number; role: string } | undefined;
      let userId: number;
      if (existing) {
        if (existing.role !== 'guru') continue;
        userId = existing.id;
        if (password) {
          updateUserWithPass.run(bcrypt.hashSync(password, 10), fullName, nip, userId);
        } else {
          updateUser.run(fullName, nip, userId);
        }
        updated++;
      } else {
        const hash = bcrypt.hashSync(password || 'guru123', 10);
        const info = insertUser.run(username, hash, fullName, nip);
        userId = Number(info.lastInsertRowid);
        created++;
      }

      if (assignmentsText) {
        const pairs = assignmentsText.split(/[;,]/).map((s) => s.trim()).filter(Boolean);
        for (const pair of pairs) {
          const parts = pair.split(/[:\-]/).map((p) => p.trim()).filter(Boolean);
          if (parts.length < 2) continue;
          const className = parts[0].toUpperCase();
          const subjectName = parts.slice(1).join(' ').toUpperCase();

          let cls = findClass.get(className) as { id: number } | undefined;
          if (!cls) {
            const cInfo = insertClass.run(className);
            cls = { id: Number(cInfo.lastInsertRowid) };
          }

          let subj = findSubject.get(subjectName) as { id: number } | undefined;
          if (!subj) {
            const isPaipp =
              subjectName === 'PAI' ||
              subjectName.includes('AGAMA') ||
              subjectName.includes('PANCASILA')
                ? 1
                : 0;
            const sInfo = insertSubject.run(subjectName, isPaipp);
            subj = { id: Number(sInfo.lastInsertRowid) };
          }

          insertAssign.run(userId, subj.id, cls.id);
        }
      }
    }
  });

  tx();
  res.json({ created, updated });
});

// --- WORKSPACE DATA ROUTES (GURU & ADMIN) ---
app.get('/api/workspace', authMiddleware, (req: AuthedRequest, res) => {
  const classId = Number(req.query.classId);
  const subjectId = Number(req.query.subjectId);
  if (!classId || !subjectId) {
    return res.status(400).json({ error: 'classId dan subjectId wajib diisi.' });
  }
  if (!canAccessClassSubject(req.user!, classId, subjectId)) {
    return res.status(403).json({ error: 'Anda tidak memiliki akses ke kelas/mapel ini.' });
  }

  const settingsRow = db.prepare('SELECT * FROM school_settings WHERE id = 1').get() as Record<string, string>;
  const classRow = db.prepare('SELECT id, name FROM classes WHERE id = ?').get(classId) as
    | { id: number; name: string }
    | undefined;
  const subjectRow = db
    .prepare('SELECT id, name, is_paipp as isPaipp FROM subjects WHERE id = ?')
    .get(subjectId) as { id: number; name: string; isPaipp: number } | undefined;

  if (!classRow || !subjectRow) {
    return res.status(404).json({ error: 'Kelas atau mapel tidak ditemukan.' });
  }

  // Find assigned teacher for signature block (fallback to current user if guru)
  const assignedTeacher = db
    .prepare(`
      SELECT u.full_name as fullName, u.nip
      FROM teacher_assignments ta
      JOIN users u ON u.id = ta.user_id
      WHERE ta.class_id = ? AND ta.subject_id = ?
      LIMIT 1
    `)
    .get(classId, subjectId) as { fullName: string; nip: string } | undefined;

  const teacherName =
    req.user!.role === 'guru'
      ? req.user!.fullName
      : assignedTeacher?.fullName || req.user!.fullName;
  const teacherNip =
    req.user!.role === 'guru'
      ? req.user!.nip
      : assignedTeacher?.nip || req.user!.nip;

  const students = db
    .prepare('SELECT id, name FROM students WHERE class_id = ? ORDER BY sort_order, id')
    .all(classId) as { id: number; name: string }[];

  const studentIds = students.map((s) => s.id);
  const formatif: Record<string, (number | null)[]> = {};
  const sumatif: Record<
    string,
    {
      lms: { tes: number | null; nonTes: number | null; sikap: number | null }[];
      sas: { tes: number | null; nonTes: number | null; sikap: number | null };
    }
  > = {};
  const hadir: Record<string, string[]> = {};

  for (const s of students) {
    const key = String(s.id);
    formatif[key] = Array(20).fill(null);
    sumatif[key] = {
      lms: Array.from({ length: 6 }, () => ({ tes: null, nonTes: null, sikap: null })),
      sas: { tes: null, nonTes: null, sikap: null },
    };
    hadir[key] = Array(30).fill('');
  }

  if (studentIds.length > 0) {
    const placeholders = studentIds.map(() => '?').join(',');
    const fRows = db
      .prepare(
        `SELECT student_id, tp_index, score FROM scores_formatif WHERE subject_id = ? AND student_id IN (${placeholders})`
      )
      .all(subjectId, ...studentIds) as { student_id: number; tp_index: number; score: number | null }[];
    for (const r of fRows) {
      const k = String(r.student_id);
      if (formatif[k]) formatif[k][r.tp_index] = r.score;
    }

    const sRows = db
      .prepare(
        `SELECT student_id, scope, tes, non_tes, sikap FROM scores_sumatif WHERE subject_id = ? AND student_id IN (${placeholders})`
      )
      .all(subjectId, ...studentIds) as {
      student_id: number;
      scope: string;
      tes: number | null;
      non_tes: number | null;
      sikap: number | null;
    }[];
    for (const r of sRows) {
      const k = String(r.student_id);
      if (!sumatif[k]) continue;
      if (r.scope === 'SAS') {
        sumatif[k].sas = { tes: r.tes, nonTes: r.non_tes, sikap: r.sikap };
      } else if (r.scope.startsWith('LM')) {
        const idx = Number(r.scope.slice(2)) - 1;
        if (idx >= 0 && idx < 6) {
          sumatif[k].lms[idx] = { tes: r.tes, nonTes: r.non_tes, sikap: r.sikap };
        }
      }
    }

    const aRows = db
      .prepare(
        `SELECT student_id, meeting_index, status FROM attendance WHERE subject_id = ? AND student_id IN (${placeholders})`
      )
      .all(subjectId, ...studentIds) as {
      student_id: number;
      meeting_index: number;
      status: string;
    }[];
    for (const r of aRows) {
      const k = String(r.student_id);
      if (hadir[k]) hadir[k][r.meeting_index] = r.status;
    }
  }

  const userRow = db
    .prepare('SELECT formula_json FROM users WHERE id = ?')
    .get(req.user!.id) as { formula_json?: string } | undefined;
  const activeFormulaJson =
    req.user!.role === 'guru' && userRow?.formula_json
      ? userRow.formula_json
      : settingsRow.formula_json;

  res.json({
    metadata: {
      schoolName: settingsRow.school_name,
      className: classRow.name,
      semester: settingsRow.semester,
      academicYear: settingsRow.academic_year,
      subjectName: subjectRow.name,
      isPaipp: Boolean(subjectRow.isPaipp),
      city: settingsRow.city,
      signDate: settingsRow.sign_date,
      principalName: settingsRow.principal_name,
      principalNip: settingsRow.principal_nip,
      teacherName,
      teacherNip,
    },
    students: students.map((s) => ({ id: String(s.id), name: s.name })),
    formatif,
    sumatif,
    hadir,
    formula: JSON.parse(activeFormulaJson),
  });
});

app.put('/api/workspace/formula', authMiddleware, (req: AuthedRequest, res) => {
  const formula = req.body?.formula;
  if (!formula || typeof formula !== 'object') {
    return res.status(400).json({ error: 'Data rumus tidak valid.' });
  }
  const json = JSON.stringify(formula);
  if (req.user!.role === 'guru') {
    db.prepare('UPDATE users SET formula_json = ? WHERE id = ?').run(
      json,
      req.user!.id
    );
  } else {
    db.prepare('UPDATE school_settings SET formula_json = ? WHERE id = 1').run(
      json
    );
  }
  res.json({ ok: true });
});

app.put('/api/workspace/formatif', authMiddleware, (req: AuthedRequest, res) => {
  const { classId, subjectId, studentId, tpIdx, score } = req.body ?? {};
  if (!canAccessClassSubject(req.user!, Number(classId), Number(subjectId))) {
    return res.status(403).json({ error: 'Akses ditolak.' });
  }
  db.prepare(`
    INSERT INTO scores_formatif (student_id, subject_id, tp_index, score)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(student_id, subject_id, tp_index) DO UPDATE SET score = excluded.score
  `).run(Number(studentId), Number(subjectId), Number(tpIdx), score ?? null);
  res.json({ ok: true });
});

app.put('/api/workspace/sumatif', authMiddleware, (req: AuthedRequest, res) => {
  const { classId, subjectId, studentId, scope, tes, nonTes, sikap } = req.body ?? {};
  if (!canAccessClassSubject(req.user!, Number(classId), Number(subjectId))) {
    return res.status(403).json({ error: 'Akses ditolak.' });
  }
  db.prepare(`
    INSERT INTO scores_sumatif (student_id, subject_id, scope, tes, non_tes, sikap)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(student_id, subject_id, scope) DO UPDATE SET
      tes = excluded.tes,
      non_tes = excluded.non_tes,
      sikap = excluded.sikap
  `).run(
    Number(studentId),
    Number(subjectId),
    String(scope),
    tes ?? null,
    nonTes ?? null,
    sikap ?? null
  );
  res.json({ ok: true });
});

app.put('/api/workspace/hadir', authMiddleware, (req: AuthedRequest, res) => {
  const { classId, subjectId, studentId, meetingIdx, status } = req.body ?? {};
  if (!canAccessClassSubject(req.user!, Number(classId), Number(subjectId))) {
    return res.status(403).json({ error: 'Akses ditolak.' });
  }
  db.prepare(`
    INSERT INTO attendance (student_id, subject_id, meeting_index, status)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(student_id, subject_id, meeting_index) DO UPDATE SET status = excluded.status
  `).run(Number(studentId), Number(subjectId), Number(meetingIdx), String(status ?? ''));
  res.json({ ok: true });
});

app.put('/api/workspace/hadir/mark-all', authMiddleware, (req: AuthedRequest, res) => {
  const { classId, subjectId, meetingIdx, status } = req.body ?? {};
  if (!canAccessClassSubject(req.user!, Number(classId), Number(subjectId))) {
    return res.status(403).json({ error: 'Akses ditolak.' });
  }
  const students = db
    .prepare('SELECT id FROM students WHERE class_id = ?')
    .all(Number(classId)) as { id: number }[];
  const upsert = db.prepare(`
    INSERT INTO attendance (student_id, subject_id, meeting_index, status)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(student_id, subject_id, meeting_index) DO UPDATE SET status = excluded.status
  `);
  const tx = db.transaction(() => {
    for (const s of students) {
      upsert.run(s.id, Number(subjectId), Number(meetingIdx), String(status ?? 'H'));
    }
  });
  tx();
  res.json({ ok: true });
});

// Serve built frontend in production
const DIST_DIR = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server Daftar Nilai berjalan di http://0.0.0.0:${PORT}`);
});

