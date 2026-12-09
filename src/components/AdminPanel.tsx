import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Building2,
  Check,
  CheckSquare,
  Download,
  Edit3,
  Plus,
  Save,
  Trash2,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import { apiFetch } from '../api/client';
import { FormulaConfig } from '../types';
import {
  downloadStudentTemplateExcel,
  downloadTeacherTemplateExcel,
  importStudentsFromExcel,
  importTeachersFromExcel,
} from '../utils/excel';

interface SubjectItem {
  id: number;
  name: string;
  isPaipp: number;
}

interface ClassItem {
  id: number;
  name: string;
  studentCount: number;
}

interface TeacherAssignment {
  id?: number;
  subjectId: number;
  subjectName?: string;
  classId: number;
  className?: string;
}

interface TeacherItem {
  id: number;
  username: string;
  fullName: string;
  nip: string;
  assignments: TeacherAssignment[];
}

interface SettingsData {
  schoolName: string;
  semester: string;
  academicYear: string;
  city: string;
  signDate: string;
  principalName: string;
  principalNip: string;
  formula: FormulaConfig;
}

interface AdminPanelProps {
  onDataChanged: () => void;
}

const GRADE_ORDER = ['VII', 'VIII', 'IX'] as const;

function getClassGrade(name: string): string {
  const trimmed = name.trim().toUpperCase();
  if (/^(VIII|8)(?:[^I]|$)/.test(trimmed)) return 'VIII';
  if (/^(VII|7)(?:[^I]|$)/.test(trimmed)) return 'VII';
  if (/^(IX|9)(?:\b|[^IVX]|$)/.test(trimmed)) return 'IX';
  return 'Lainnya';
}

function groupClassesByGrade(classes: ClassItem[]): { grade: string; items: ClassItem[] }[] {
  const buckets = new Map<string, ClassItem[]>();
  for (const c of classes) {
    const grade = getClassGrade(c.name);
    const list = buckets.get(grade) ?? [];
    list.push(c);
    buckets.set(grade, list);
  }

  const orderedGrades = [
    ...GRADE_ORDER.filter((g) => buckets.has(g)),
    ...Array.from(buckets.keys()).filter(
      (g) => !(GRADE_ORDER as readonly string[]).includes(g)
    ),
  ];

  return orderedGrades.map((grade) => ({
    grade,
    items: (buckets.get(grade) ?? []).slice().sort((a, b) =>
      a.name.localeCompare(b.name, 'id', { numeric: true, sensitivity: 'base' })
    ),
  }));
}

export const AdminPanel: React.FC<AdminPanelProps> = ({ onDataChanged }) => {
  const [subTab, setSubTab] = useState<'teaching' | 'teachers' | 'classes' | 'subjects' | 'school'>('teaching');
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const [settings, setSettings] = useState<SettingsData | null>(null);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [teachers, setTeachers] = useState<TeacherItem[]>([]);

  // Subject form
  const [newSubjName, setNewSubjName] = useState('');
  const [newSubjPaipp, setNewSubjPaipp] = useState(false);

  // Class & Students state
  const [newClassName, setNewClassName] = useState('');
  const [selectedClassId, setSelectedClassId] = useState<number | null>(null);
  const [classStudents, setClassStudents] = useState<{ id?: number | string; name: string }[]>([]);
  const [newStudentName, setNewStudentName] = useState('');
  const [bulkText, setBulkText] = useState('');
  const [showBulk, setShowBulk] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const teacherFileRef = useRef<HTMLInputElement>(null);

  // Teaching Data (Data Mengajar) state
  const [teachingTeacherId, setTeachingTeacherId] = useState<number | null>(null);
  const [subjectClassMap, setSubjectClassMap] = useState<Record<number, number[]>>({});
  const [activeSubjId, setActiveSubjId] = useState<number | null>(null);
  const [savingTeaching, setSavingTeaching] = useState(false);
  const [editingTeacherId, setEditingTeacherId] = useState<number | null>(null);
  const [tUsername, setTUsername] = useState('');
  const [tPassword, setTPassword] = useState('');
  const [tFullName, setTFullName] = useState('');
  const [tNip, setTNip] = useState('');
  const [tAssignments, setTAssignments] = useState<{ subjectId: number; classId: number }[]>([]);
  const [assignSubjId, setAssignSubjId] = useState<number>(0);
  const [assignClassId, setAssignClassId] = useState<number>(0);

  const loadOverview = async () => {
    setLoading(true);
    try {
      const data = await apiFetch<{
        settings: SettingsData;
        subjects: SubjectItem[];
        classes: ClassItem[];
        teachers: TeacherItem[];
      }>('/api/admin/overview');
      setSettings(data.settings);
      setSubjects(data.subjects);
      setClasses(data.classes);
      setTeachers(data.teachers);
      if (!assignSubjId && data.subjects.length > 0) setAssignSubjId(data.subjects[0].id);
      if (!assignClassId && data.classes.length > 0) setAssignClassId(data.classes[0].id);
      if (!selectedClassId && data.classes.length > 0) {
        setSelectedClassId(data.classes[0].id);
      }
      if (!teachingTeacherId && data.teachers.length > 0) {
        setTeachingTeacherId(data.teachers[0].id);
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal memuat data admin.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!teachingTeacherId) return;
    const t = teachers.find((x) => x.id === teachingTeacherId);
    if (!t) return;
    const map: Record<number, number[]> = {};
    for (const a of t.assignments) {
      if (!map[a.subjectId]) map[a.subjectId] = [];
      if (!map[a.subjectId].includes(a.classId)) {
        map[a.subjectId].push(a.classId);
      }
    }
    setSubjectClassMap(map);
    const firstSubjId = t.assignments.length > 0 ? t.assignments[0].subjectId : null;
    setActiveSubjId(firstSubjId);
  }, [teachingTeacherId, teachers]);

  const handleSaveTeaching = async () => {
    if (!teachingTeacherId) return;
    setSavingTeaching(true);
    try {
      const assignments: { subjectId: number; classId: number }[] = [];
      for (const [sIdStr, classIds] of Object.entries(subjectClassMap)) {
        const subjectId = Number(sIdStr);
        for (const classId of classIds) {
          assignments.push({ subjectId, classId });
        }
      }
      await apiFetch(`/api/admin/teachers/${teachingTeacherId}/assignments`, {
        method: 'PUT',
        body: JSON.stringify({ assignments }),
      });
      await loadOverview();
      onDataChanged();
      notify('Data mengajar guru berhasil disimpan.');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal menyimpan data mengajar.');
    } finally {
      setSavingTeaching(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  useEffect(() => {
    if (!selectedClassId) return;
    apiFetch<{ students: { id: number; name: string }[] }>(
      `/api/admin/classes/${selectedClassId}/students`
    )
      .then((res) => setClassStudents(res.students))
      .catch(() => setClassStudents([]));
  }, [selectedClassId]);

  const notify = (text: string) => {
    setErr('');
    setMsg(text);
    setTimeout(() => setMsg(''), 3000);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    try {
      await apiFetch('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify(settings),
      });
      notify('Pengaturan sekolah & rumus berhasil disimpan.');
      onDataChanged();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal menyimpan pengaturan.');
    }
  };

  // --- Subjects ---
  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubjName.trim()) return;
    try {
      await apiFetch('/api/admin/subjects', {
        method: 'POST',
        body: JSON.stringify({ name: newSubjName, isPaipp: newSubjPaipp }),
      });
      setNewSubjName('');
      setNewSubjPaipp(false);
      await loadOverview();
      onDataChanged();
      notify('Mata pelajaran ditambahkan.');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal menambah mapel.');
    }
  };

  const handleTogglePaipp = async (subj: SubjectItem) => {
    try {
      await apiFetch(`/api/admin/subjects/${subj.id}`, {
        method: 'PUT',
        body: JSON.stringify({ name: subj.name, isPaipp: !subj.isPaipp }),
      });
      await loadOverview();
      onDataChanged();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal mengubah mapel.');
    }
  };

  const handleDeleteSubject = async (id: number) => {
    if (!window.confirm('Hapus mata pelajaran ini? Nilai terkait mapel ini juga akan terhapus.')) return;
    await apiFetch(`/api/admin/subjects/${id}`, { method: 'DELETE' });
    await loadOverview();
    onDataChanged();
  };

  // --- Classes & Students ---
  const handleAddClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClassName.trim()) return;
    try {
      const created = await apiFetch<{ id: number; name: string }>('/api/admin/classes', {
        method: 'POST',
        body: JSON.stringify({ name: newClassName }),
      });
      setNewClassName('');
      await loadOverview();
      setSelectedClassId(created.id);
      onDataChanged();
      notify(`Kelas ${created.name} ditambahkan.`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal menambah kelas.');
    }
  };

  const handleDeleteClass = async (id: number) => {
    if (!window.confirm('Hapus kelas ini beserta seluruh siswa dan nilainya?')) return;
    await apiFetch(`/api/admin/classes/${id}`, { method: 'DELETE' });
    if (selectedClassId === id) setSelectedClassId(null);
    await loadOverview();
    onDataChanged();
  };

  const handleSaveStudents = async () => {
    if (!selectedClassId) return;
    try {
      const res = await apiFetch<{ students: { id: number; name: string }[] }>(
        `/api/admin/classes/${selectedClassId}/students`,
        {
          method: 'PUT',
          body: JSON.stringify({ students: classStudents }),
        }
      );
      setClassStudents(res.students);
      await loadOverview();
      onDataChanged();
      notify('Daftar siswa berhasil disimpan ke database.');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal menyimpan siswa.');
    }
  };

  const handleExcelImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const imported = await importStudentsFromExcel(file);
      if (imported.length > 0) {
        setClassStudents(imported.map((s) => ({ name: s.name })));
      }
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  // --- Teachers ---
  const resetTeacherForm = () => {
    setEditingTeacherId(null);
    setTUsername('');
    setTPassword('');
    setTFullName('');
    setTNip('');
    setTAssignments([]);
  };

  const startEditTeacher = (t: TeacherItem) => {
    setEditingTeacherId(t.id);
    setTUsername(t.username);
    setTPassword('');
    setTFullName(t.fullName);
    setTNip(t.nip);
    setTAssignments(
      t.assignments.map((a) => ({ subjectId: a.subjectId, classId: a.classId }))
    );
  };

  const handleAddAssignmentPair = () => {
    if (!assignSubjId || !assignClassId) return;
    const exists = tAssignments.some(
      (a) => a.subjectId === assignSubjId && a.classId === assignClassId
    );
    if (!exists) {
      setTAssignments([...tAssignments, { subjectId: assignSubjId, classId: assignClassId }]);
    }
  };

  const handleSaveTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingTeacherId) {
        await apiFetch(`/api/admin/teachers/${editingTeacherId}`, {
          method: 'PUT',
          body: JSON.stringify({
            username: tUsername,
            password: tPassword || undefined,
            fullName: tFullName,
            nip: tNip,
            assignments: tAssignments,
          }),
        });
        notify('Akun guru diperbarui.');
      } else {
        await apiFetch('/api/admin/teachers', {
          method: 'POST',
          body: JSON.stringify({
            username: tUsername,
            password: tPassword,
            fullName: tFullName,
            nip: tNip,
            assignments: tAssignments,
          }),
        });
        notify('Akun guru baru berhasil dibuat.');
      }
      resetTeacherForm();
      await loadOverview();
      onDataChanged();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal menyimpan akun guru.');
    }
  };

  const handleDeleteTeacher = async (id: number) => {
    if (!window.confirm('Hapus akun guru ini?')) return;
    await apiFetch(`/api/admin/teachers/${id}`, { method: 'DELETE' });
    if (editingTeacherId === id) resetTeacherForm();
    await loadOverview();
    onDataChanged();
  };

  const handleTeacherExcelImport = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const imported = await importTeachersFromExcel(file);
      if (imported.length === 0) {
        setErr('Tidak ada data guru valid di file Excel.');
        return;
      }
      const res = await apiFetch<{ created: number; updated: number }>(
        '/api/admin/teachers/import',
        {
          method: 'POST',
          body: JSON.stringify({ teachers: imported }),
        }
      );
      await loadOverview();
      onDataChanged();
      notify(`Impor guru selesai: ${res.created} dibuat, ${res.updated} diperbarui.`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal mengimpor data guru.');
    } finally {
      if (teacherFileRef.current) teacherFileRef.current.value = '';
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-sm text-slate-500">Memuat panel admin...</div>;
  }

  return (
    <div className="space-y-5">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSubTab('teaching')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium ${
              subTab === 'teaching'
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <CheckSquare className="w-4 h-4" />
            Data Mengajar
          </button>
          <button
            type="button"
            onClick={() => setSubTab('teachers')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium ${
              subTab === 'teachers'
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <UserPlus className="w-4 h-4" />
            Akun Guru & Penugasan
          </button>
          <button
            type="button"
            onClick={() => setSubTab('classes')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium ${
              subTab === 'classes'
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Users className="w-4 h-4" />
            Daftar Kelas & Siswa
          </button>
          <button
            type="button"
            onClick={() => setSubTab('subjects')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium ${
              subTab === 'subjects'
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            Mata Pelajaran
          </button>
          <button
            type="button"
            onClick={() => setSubTab('school')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium ${
              subTab === 'school'
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Building2 className="w-4 h-4" />
            Sekolah & Rumus Nilai
          </button>
        </div>

        {msg && (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 bg-emerald-50 px-3 py-1 rounded-lg">
            <Check className="w-3.5 h-3.5" />
            {msg}
          </span>
        )}
        {err && (
          <span className="text-xs font-medium text-rose-700 bg-rose-50 px-3 py-1 rounded-lg">
            {err}
          </span>
        )}
      </div>

      {/* TAB: DATA MENGAJAR (CHECKBOX MAPEL & KELAS) */}
      {subTab === 'teaching' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Pilih Guru */}
          <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-3 h-fit">
            <h3 className="text-sm font-bold text-slate-900">
              Pilih Guru ({teachers.length})
            </h3>
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden max-h-[460px] overflow-y-auto">
              {teachers.length === 0 && (
                <div className="p-4 text-xs text-slate-400 text-center">
                  Belum ada akun guru. Buat akun guru terlebih dahulu di tab Akun Guru.
                </div>
              )}
              {teachers.map((t) => {
                const active = teachingTeacherId === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTeachingTeacherId(t.id)}
                    className={`w-full text-left px-3 py-2.5 flex items-center justify-between gap-2 transition-colors ${
                      active
                        ? 'bg-blue-50 text-blue-800'
                        : 'hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">
                        {t.fullName}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        @{t.username}
                      </div>
                    </div>
                    <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full shrink-0">
                      {t.assignments.length} tugas
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Centang Mapel & Kelas */}
          <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-5">
            {!teachingTeacherId ? (
              <div className="text-sm text-slate-500 py-8 text-center">
                Pilih guru di sebelah kiri untuk mengatur mapel dan kelas yang diampu.
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Data Mengajar:{' '}
                      {teachers.find((t) => t.id === teachingTeacherId)?.fullName}
                    </h3>
                    <p className="text-xs text-slate-500">
                      Centang satu atau lebih mata pelajaran, lalu klik mapelnya untuk memilih kelas yang diampu.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={savingTeaching}
                    onClick={handleSaveTeaching}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white px-4 py-2 text-xs font-semibold"
                  >
                    <Save className="w-4 h-4" />
                    {savingTeaching ? 'Menyimpan...' : 'Simpan Data Mengajar'}
                  </button>
                </div>

                {(() => {
                  const checkedSubjIds = Object.keys(subjectClassMap).map(Number);
                  const activeSubject = subjects.find((s) => s.id === activeSubjId) ?? null;
                  const activeClassIds =
                    activeSubjId !== null ? (subjectClassMap[activeSubjId] ?? []) : [];
                  const totalAssignments = Object.values(subjectClassMap).reduce(
                    (sum, ids) => sum + ids.length,
                    0
                  );

                  const toggleSubject = (subjId: number) => {
                    setSubjectClassMap((prev) => {
                      const next = { ...prev };
                      if (subjId in next) {
                        delete next[subjId];
                        if (activeSubjId === subjId) {
                          const remaining = Object.keys(next).map(Number);
                          setActiveSubjId(remaining.length > 0 ? remaining[0] : null);
                        }
                      } else {
                        next[subjId] = [];
                        setActiveSubjId(subjId);
                      }
                      return next;
                    });
                  };

                  const setActiveSubjectClasses = (updater: (prevIds: number[]) => number[]) => {
                    if (activeSubjId === null) return;
                    setSubjectClassMap((prev) => ({
                      ...prev,
                      [activeSubjId]: updater(prev[activeSubjId] ?? []),
                    }));
                  };

                  const emptyClassSubjects = checkedSubjIds
                    .filter((id) => (subjectClassMap[id] ?? []).length === 0)
                    .map((id) => subjects.find((s) => s.id === id)?.name)
                    .filter(Boolean);

                  return (
                    <>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        {/* Centang Mapel */}
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                              1. Mata Pelajaran ({checkedSubjIds.length} dipilih)
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                if (checkedSubjIds.length === subjects.length) {
                                  setSubjectClassMap({});
                                  setActiveSubjId(null);
                                } else {
                                  setSubjectClassMap((prev) => {
                                    const next = { ...prev };
                                    for (const s of subjects) {
                                      if (!(s.id in next)) next[s.id] = [];
                                    }
                                    return next;
                                  });
                                  if (activeSubjId === null && subjects.length > 0) {
                                    setActiveSubjId(subjects[0].id);
                                  }
                                }
                              }}
                              className="text-[11px] text-blue-600 hover:underline"
                            >
                              {checkedSubjIds.length === subjects.length
                                ? 'Hapus Semua'
                                : 'Pilih Semua'}
                            </button>
                          </div>
                          <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 max-h-72 overflow-y-auto">
                            {subjects.map((s) => {
                              const checked = s.id in subjectClassMap;
                              const isActive = activeSubjId === s.id;
                              const classCount = (subjectClassMap[s.id] ?? []).length;
                              return (
                                <div
                                  key={s.id}
                                  onClick={() => {
                                    if (!checked) {
                                      toggleSubject(s.id);
                                    } else {
                                      setActiveSubjId(s.id);
                                    }
                                  }}
                                  className={`flex items-center justify-between px-3 py-2 text-xs cursor-pointer transition-colors ${
                                    isActive
                                      ? 'bg-blue-50 border-l-4 border-l-blue-600'
                                      : checked
                                        ? 'bg-blue-50/40 hover:bg-blue-50/70'
                                        : 'hover:bg-slate-50'
                                  }`}
                                >
                                  <span className="flex items-center gap-2.5">
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onClick={(e) => e.stopPropagation()}
                                      onChange={() => toggleSubject(s.id)}
                                      className="rounded border-slate-300 text-blue-600"
                                    />
                                    <span
                                      className={`font-medium ${
                                        isActive ? 'text-blue-900 font-semibold' : 'text-slate-800'
                                      }`}
                                    >
                                      {s.name}
                                    </span>
                                  </span>
                                  <span className="flex items-center gap-1.5">
                                    {checked && (
                                      <span
                                        className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                                          classCount > 0
                                            ? 'bg-blue-100 text-blue-700'
                                            : 'bg-amber-100 text-amber-700'
                                        }`}
                                      >
                                        {classCount > 0 ? `${classCount} kelas` : 'Pilih kelas'}
                                      </span>
                                    )}
                                    {Boolean(s.isPaipp) && (
                                      <span className="text-[10px] bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded">
                                        PAI-PP
                                      </span>
                                    )}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {/* Centang Kelas per Mapel */}
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-slate-700 uppercase tracking-wide truncate">
                              2. Kelas{activeSubject ? `: ${activeSubject.name}` : ''} ({activeClassIds.length} dipilih)
                            </span>
                            {activeSubject && (
                              <button
                                type="button"
                                onClick={() =>
                                  setActiveSubjectClasses((prevIds) =>
                                    prevIds.length === classes.length
                                      ? []
                                      : classes.map((c) => c.id)
                                  )
                                }
                                className="text-[11px] text-blue-600 hover:underline shrink-0"
                              >
                                {activeClassIds.length === classes.length
                                  ? 'Hapus Semua'
                                  : 'Pilih Semua'}
                              </button>
                            )}
                          </div>
                          <div className="border border-slate-200 rounded-lg p-3 max-h-72 overflow-y-auto space-y-3">
                            {!activeSubject ? (
                              <div className="py-16 text-center text-xs text-slate-400">
                                Centang atau klik salah satu mata pelajaran di sebelah kiri untuk memilih kelasnya.
                              </div>
                            ) : (
                              groupClassesByGrade(classes).map(({ grade, items }) => {
                                const gradeIds = items.map((c) => c.id);
                                const selectedInGrade = gradeIds.filter((id) =>
                                  activeClassIds.includes(id)
                                ).length;
                                const allInGradeSelected =
                                  items.length > 0 && selectedInGrade === items.length;
                                return (
                                  <div key={grade} className="space-y-1.5">
                                    <div className="flex items-center justify-between border-b border-slate-100 pb-1">
                                      <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wide">
                                        {grade === 'Lainnya' ? 'Lainnya' : `Tingkat ${grade}`} ({selectedInGrade}/{items.length})
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setActiveSubjectClasses((prevIds) =>
                                            allInGradeSelected
                                              ? prevIds.filter((id) => !gradeIds.includes(id))
                                              : Array.from(new Set([...prevIds, ...gradeIds]))
                                          )
                                        }
                                        className="text-[11px] text-blue-600 hover:underline"
                                      >
                                        {allInGradeSelected ? 'Hapus' : 'Pilih Semua'}
                                      </button>
                                    </div>
                                    <div className="grid grid-cols-2 gap-2">
                                      {items.map((c) => {
                                        const checked = activeClassIds.includes(c.id);
                                        return (
                                          <label
                                            key={c.id}
                                            className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                                              checked
                                                ? 'bg-blue-50 border-blue-300 text-blue-800 font-semibold'
                                                : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                                            }`}
                                          >
                                            <input
                                              type="checkbox"
                                              checked={checked}
                                              onChange={() =>
                                                setActiveSubjectClasses((prevIds) =>
                                                  prevIds.includes(c.id)
                                                    ? prevIds.filter((id) => id !== c.id)
                                                    : [...prevIds, c.id]
                                                )
                                              }
                                              className="rounded border-slate-300 text-blue-600"
                                            />
                                            <span>Kelas {c.name}</span>
                                          </label>
                                        );
                                      })}
                                    </div>
                                  </div>
                                );
                              })
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Ringkasan Kombinasi */}
                      <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs text-slate-600 space-y-1">
                        <div>
                          <strong>Ringkasan Penugasan:</strong>{' '}
                          {checkedSubjIds.length === 0 || totalAssignments === 0 ? (
                            <span className="text-amber-600">
                              Pilih minimal 1 mata pelajaran dan 1 kelas.
                            </span>
                          ) : (
                            <span>
                              {checkedSubjIds.length} mapel •{' '}
                              <strong>{totalAssignments} penugasan</strong> aktif saat guru login:{' '}
                              {checkedSubjIds
                                .filter((id) => (subjectClassMap[id] ?? []).length > 0)
                                .map((id) => {
                                  const name = subjects.find((s) => s.id === id)?.name ?? '';
                                  return `${name} (${(subjectClassMap[id] ?? []).length} kelas)`;
                                })
                                .join(', ')}
                              .
                            </span>
                          )}
                        </div>
                        {emptyClassSubjects.length > 0 && totalAssignments > 0 && (
                          <div className="text-amber-600">
                            Catatan: {emptyClassSubjects.join(', ')} belum dipilih kelasnya (tidak akan disimpan).
                          </div>
                        )}
                      </div>
                    </>
                  );
                })()}
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB: GURU & PENUGASAN */}
      {subTab === 'teachers' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={handleSaveTeacher}
            className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4 h-fit"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {editingTeacherId ? 'Edit Akun Guru' : 'Buat Akun Guru Baru'}
              </h3>
              {editingTeacherId && (
                <button
                  type="button"
                  onClick={resetTeacherForm}
                  className="text-xs text-slate-500 hover:text-slate-700"
                >
                  Batal Edit
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Username Login
                </label>
                <input
                  type="text"
                  required
                  value={tUsername}
                  onChange={(e) => setTUsername(e.target.value)}
                  placeholder="mis. budi"
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {editingTeacherId ? 'Password Baru (Opsional)' : 'Password'}
                </label>
                <input
                  type="password"
                  required={!editingTeacherId}
                  value={tPassword}
                  onChange={(e) => setTPassword(e.target.value)}
                  placeholder={editingTeacherId ? 'Kosongkan jika tetap' : 'Minimal 4 karakter'}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Nama Lengkap & Gelar
                </label>
                <input
                  type="text"
                  required
                  value={tFullName}
                  onChange={(e) => setTFullName(e.target.value)}
                  placeholder="mis. IDRIS, S.Pd."
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  NIP
                </label>
                <input
                  type="text"
                  value={tNip}
                  onChange={(e) => setTNip(e.target.value)}
                  placeholder="19690915..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 space-y-2">
              <label className="block text-xs font-semibold text-slate-700">
                Penugasan Mapel & Kelas yang Diampu
              </label>
              <div className="flex gap-2">
                <select
                  value={assignClassId}
                  onChange={(e) => setAssignClassId(Number(e.target.value))}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      Kelas {c.name}
                    </option>
                  ))}
                </select>
                <select
                  value={assignSubjId}
                  onChange={(e) => setAssignSubjId(Number(e.target.value))}
                  className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleAddAssignmentPair}
                  className="rounded-lg bg-slate-800 hover:bg-slate-900 text-white px-3 py-1.5 text-xs font-medium"
                >
                  + Tambah
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1">
                {tAssignments.length === 0 && (
                  <span className="text-xs text-slate-400">
                    Belum ada kelas & mapel yang ditambahkan.
                  </span>
                )}
                {tAssignments.map((a, idx) => {
                  const sName = subjects.find((s) => s.id === a.subjectId)?.name ?? '';
                  const cName = classes.find((c) => c.id === a.classId)?.name ?? '';
                  return (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1.5 bg-blue-50 text-blue-800 border border-blue-200 px-2.5 py-1 rounded-full text-xs"
                    >
                      <strong>{cName}</strong> • {sName}
                      <button
                        type="button"
                        onClick={() =>
                          setTAssignments(tAssignments.filter((_, i) => i !== idx))
                        }
                        className="text-blue-500 hover:text-rose-600 font-bold"
                      >
                        ×
                      </button>
                    </span>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white py-2 text-sm font-medium"
            >
              <Save className="w-4 h-4" />
              {editingTeacherId ? 'Simpan Perubahan Guru' : 'Simpan Akun Guru'}
            </button>
          </form>

          <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h3 className="text-sm font-bold text-slate-900">
                Daftar Akun Guru ({teachers.length})
              </h3>
              <div className="flex flex-wrap gap-2">
                <input
                  ref={teacherFileRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleTeacherExcelImport}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={downloadTeacherTemplateExcel}
                  className="inline-flex items-center gap-1 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 px-2.5 py-1.5 rounded-lg"
                >
                  <Download className="w-3.5 h-3.5" />
                  Template Excel
                </button>
                <button
                  type="button"
                  onClick={() => teacherFileRef.current?.click()}
                  className="inline-flex items-center gap-1 text-xs bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 px-3 py-1.5 rounded-lg font-medium"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Impor Excel Guru
                </button>
              </div>
            </div>
            <div className="divide-y divide-slate-100">
              {teachers.map((t) => (
                <div
                  key={t.id}
                  className="py-3 flex flex-wrap items-start justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-slate-900">
                        {t.fullName}
                      </span>
                      <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-mono">
                        @{t.username}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500">
                      NIP: {t.nip || '-'}
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {t.assignments.length === 0 ? (
                        <span className="text-xs text-amber-600">
                          Belum ada penugasan kelas/mapel
                        </span>
                      ) : (
                        t.assignments.map((a, idx) => (
                          <span
                            key={idx}
                            className="text-[11px] bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full"
                          >
                            {a.className} — {a.subjectName}
                          </span>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => startEditTeacher(t)}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50"
                      title="Edit Guru"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteTeacher(t.id)}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                      title="Hapus Guru"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB: KELAS & SISWA */}
      {subTab === 'classes' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4 h-fit">
            <h3 className="text-sm font-bold text-slate-900">Daftar Kelas</h3>
            <form onSubmit={handleAddClass} className="flex gap-2">
              <input
                type="text"
                value={newClassName}
                onChange={(e) => setNewClassName(e.target.value)}
                placeholder="Nama kelas (mis. IX A)"
                className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
              <button
                type="submit"
                className="rounded-lg bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 text-xs font-medium"
              >
                <Plus className="w-4 h-4" />
              </button>
            </form>

            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
              {classes.map((c) => (
                <div
                  key={c.id}
                  onClick={() => setSelectedClassId(c.id)}
                  className={`flex items-center justify-between px-3 py-2.5 cursor-pointer text-sm ${
                    selectedClassId === c.id
                      ? 'bg-blue-50 text-blue-800 font-semibold'
                      : 'hover:bg-slate-50'
                  }`}
                >
                  <span>
                    Kelas {c.name}{' '}
                    <span className="text-xs font-normal text-slate-500">
                      ({c.studentCount} siswa)
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteClass(c.id);
                    }}
                    className="text-slate-400 hover:text-rose-600 p-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">
                Siswa Kelas{' '}
                {classes.find((c) => c.id === selectedClassId)?.name || '-'} (
                {classStudents.length})
              </h3>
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
                  onClick={downloadStudentTemplateExcel}
                  className="inline-flex items-center gap-1 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 px-2.5 py-1.5 rounded-lg"
                >
                  <Download className="w-3.5 h-3.5" />
                  Template Excel
                </button>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center gap-1 text-xs bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-lg"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Impor Excel
                </button>
                <button
                  type="button"
                  onClick={() => setShowBulk(!showBulk)}
                  className="text-xs bg-blue-50 hover:bg-blue-100 text-blue-700 px-3 py-1.5 rounded-lg"
                >
                  Tempel Nama
                </button>
                <button
                  type="button"
                  onClick={handleSaveStudents}
                  className="inline-flex items-center gap-1 text-xs bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-1.5 rounded-lg font-medium"
                >
                  <Save className="w-3.5 h-3.5" />
                  Simpan Siswa
                </button>
              </div>
            </div>

            {showBulk && (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                <textarea
                  rows={4}
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  placeholder="Satu nama siswa per baris..."
                  className="w-full rounded border border-slate-300 p-2 text-xs font-mono"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowBulk(false)}
                    className="text-xs px-3 py-1 text-slate-600"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const lines = bulkText
                        .split(/\r?\n/)
                        .map((l) => l.trim().toUpperCase())
                        .filter(Boolean);
                      if (lines.length > 0) {
                        setClassStudents(lines.map((name) => ({ name })));
                        setBulkText('');
                        setShowBulk(false);
                      }
                    }}
                    className="text-xs px-3 py-1 bg-blue-600 text-white rounded"
                  >
                    Terapkan
                  </button>
                </div>
              </div>
            )}

            <div className="flex gap-2">
              <input
                type="text"
                value={newStudentName}
                onChange={(e) => setNewStudentName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    const n = newStudentName.trim().toUpperCase();
                    if (n) {
                      setClassStudents([...classStudents, { name: n }]);
                      setNewStudentName('');
                    }
                  }
                }}
                placeholder="Tambah nama siswa baru..."
                className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
              <button
                type="button"
                onClick={() => {
                  const n = newStudentName.trim().toUpperCase();
                  if (n) {
                    setClassStudents([...classStudents, { name: n }]);
                    setNewStudentName('');
                  }
                }}
                className="rounded-lg bg-slate-800 hover:bg-slate-900 text-white px-3 py-1.5 text-xs font-medium"
              >
                + Tambah
              </button>
            </div>

            <div className="max-h-96 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100">
              {classStudents.map((st, idx) => (
                <div key={idx} className="flex items-center gap-3 px-3 py-1.5">
                  <span className="w-6 text-xs text-slate-400 text-right">
                    {idx + 1}.
                  </span>
                  <input
                    type="text"
                    value={st.name}
                    onChange={(e) =>
                      setClassStudents(
                        classStudents.map((item, i) =>
                          i === idx ? { ...item, name: e.target.value } : item
                        )
                      )
                    }
                    className="flex-1 text-sm bg-transparent focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setClassStudents(classStudents.filter((_, i) => i !== idx))
                    }
                    className="text-slate-400 hover:text-rose-600 p-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB: MATA PELAJARAN */}
      {subTab === 'subjects' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-slate-900">
            Daftar Mata Pelajaran ({subjects.length})
          </h3>
          <form onSubmit={handleAddSubject} className="flex flex-wrap items-center gap-3">
            <input
              type="text"
              value={newSubjName}
              onChange={(e) => setNewSubjName(e.target.value)}
              placeholder="Nama mata pelajaran baru..."
              className="flex-1 min-w-[220px] rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            />
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={newSubjPaipp}
                onChange={(e) => setNewSubjPaipp(e.target.checked)}
              />
              Khusus PAI / Pend. Pancasila (ada kolom SIKAP)
            </label>
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white px-4 py-1.5 text-xs font-medium"
            >
              <Plus className="w-4 h-4" />
              Tambah Mapel
            </button>
          </form>

          <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
            {subjects.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between px-4 py-2.5 text-sm"
              >
                <div className="flex items-center gap-2.5">
                  <span className="font-medium text-slate-900">{s.name}</span>
                  {Boolean(s.isPaipp) && (
                    <span className="text-[11px] bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full">
                      Sumatif PAI-PP (Kolom SIKAP)
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(s.isPaipp)}
                      onChange={() => handleTogglePaipp(s)}
                    />
                    PAI-PP
                  </label>
                  <button
                    type="button"
                    onClick={() => handleDeleteSubject(s.id)}
                    className="text-slate-400 hover:text-rose-600 p-1"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: SEKOLAH & RUMUS */}
      {subTab === 'school' && settings && (
        <form
          onSubmit={handleSaveSettings}
          className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-5"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              Identitas Sekolah & Rumus Penilaian
            </h3>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white px-4 py-1.5 text-xs font-medium"
            >
              <Save className="w-4 h-4" />
              Simpan Pengaturan
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Nama Sekolah
              </label>
              <input
                type="text"
                value={settings.schoolName}
                onChange={(e) =>
                  setSettings({ ...settings, schoolName: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Semester
              </label>
              <select
                value={settings.semester}
                onChange={(e) =>
                  setSettings({ ...settings, semester: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white"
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
                value={settings.academicYear}
                onChange={(e) =>
                  setSettings({ ...settings, academicYear: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Kepala Sekolah
              </label>
              <input
                type="text"
                value={settings.principalName}
                onChange={(e) =>
                  setSettings({ ...settings, principalName: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                NIP Kepala Sekolah
              </label>
              <input
                type="text"
                value={settings.principalNip}
                onChange={(e) =>
                  setSettings({ ...settings, principalNip: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Kota & Tanggal TTD
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={settings.city}
                  onChange={(e) =>
                    setSettings({ ...settings, city: e.target.value })
                  }
                  className="w-28 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
                <input
                  type="text"
                  value={settings.signDate}
                  onChange={(e) =>
                    setSettings({ ...settings, signDate: e.target.value })
                  }
                  placeholder="15 Desember 2026"
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700">
                Rumus NILAI RAPOR
              </label>
              <div className="flex gap-4 text-sm">
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="radio"
                    checked={settings.formula.raporMode === 'average'}
                    onChange={() =>
                      setSettings({
                        ...settings,
                        formula: { ...settings.formula, raporMode: 'average' },
                      })
                    }
                  />
                  Rata-rata (LM 1–6 + SAS)
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="radio"
                    checked={settings.formula.raporMode === 'weighted'}
                    onChange={() =>
                      setSettings({
                        ...settings,
                        formula: { ...settings.formula, raporMode: 'weighted' },
                      })
                    }
                  />
                  Pembobotan (%)
                </label>
              </div>
              {settings.formula.raporMode === 'weighted' && (
                <div className="flex gap-3 text-xs">
                  <label className="flex items-center gap-1">
                    LM (%):
                    <input
                      type="number"
                      value={settings.formula.lmWeight}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          formula: {
                            ...settings.formula,
                            lmWeight: Number(e.target.value) || 0,
                          },
                        })
                      }
                      className="w-16 rounded border border-slate-300 px-2 py-1"
                    />
                  </label>
                  <label className="flex items-center gap-1">
                    SAS (%):
                    <input
                      type="number"
                      value={settings.formula.sasWeight}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          formula: {
                            ...settings.formula,
                            sasWeight: Number(e.target.value) || 0,
                          },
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
                Rumus NS PAI-PP (Tes, Non Tes, SIKAP)
              </label>
              <div className="flex gap-4 text-sm">
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="radio"
                    checked={settings.formula.paippMode === 'average'}
                    onChange={() =>
                      setSettings({
                        ...settings,
                        formula: { ...settings.formula, paippMode: 'average' },
                      })
                    }
                  />
                  Rata-rata komponen terisi
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="radio"
                    checked={settings.formula.paippMode === 'weighted'}
                    onChange={() =>
                      setSettings({
                        ...settings,
                        formula: { ...settings.formula, paippMode: 'weighted' },
                      })
                    }
                  />
                  Pembobotan (%)
                </label>
              </div>
              {settings.formula.paippMode === 'weighted' && (
                <div className="flex gap-3 text-xs">
                  <label className="flex items-center gap-1">
                    Tes:
                    <input
                      type="number"
                      value={settings.formula.tesWeight}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          formula: {
                            ...settings.formula,
                            tesWeight: Number(e.target.value) || 0,
                          },
                        })
                      }
                      className="w-14 rounded border border-slate-300 px-2 py-1"
                    />
                  </label>
                  <label className="flex items-center gap-1">
                    Non Tes:
                    <input
                      type="number"
                      value={settings.formula.nonTesWeight}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          formula: {
                            ...settings.formula,
                            nonTesWeight: Number(e.target.value) || 0,
                          },
                        })
                      }
                      className="w-14 rounded border border-slate-300 px-2 py-1"
                    />
                  </label>
                  <label className="flex items-center gap-1">
                    Sikap:
                    <input
                      type="number"
                      value={settings.formula.sikapWeight}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          formula: {
                            ...settings.formula,
                            sikapWeight: Number(e.target.value) || 0,
                          },
                        })
                      }
                      className="w-14 rounded border border-slate-300 px-2 py-1"
                    />
                  </label>
                </div>
              )}
            </div>
          </div>
        </form>
      )}
    </div>
  );
};

