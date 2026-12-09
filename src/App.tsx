import React, { useCallback, useEffect, useState } from 'react';
import {
  BookMarked,
  BookOpenCheck,
  CalendarCheck,
  ClipboardList,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import {
  AppState,
  AttendanceStatus,
  FormulaConfig,
  ModuleTab,
  SumatifComponentScore,
} from './types';
import { createEmptySumatif, isPaiPpSubject } from './data/defaultData';
import { FormatifView } from './components/FormatifView';
import { SumatifView } from './components/SumatifView';
import { HadirView } from './components/HadirView';
import { CoverView } from './components/CoverView';
import { AdminPanel } from './components/AdminPanel';
import { AuthAssignment, AuthUser, LoginView } from './components/LoginView';
import { apiFetch, getToken, setToken } from './api/client';

export function App() {
  const [authChecked, setAuthChecked] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [assignments, setAssignments] = useState<AuthAssignment[]>([]);
  const [selectedPairKey, setSelectedPairKey] = useState<string>('');
  const [activeTab, setActiveTab] = useState<ModuleTab>('formatif');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [workspace, setWorkspace] = useState<AppState | null>(null);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);

  const selectedAssignment = assignments.find(
    (a) => `${a.classId}:${a.subjectId}` === selectedPairKey
  );

  const applyAssignments = useCallback((list: AuthAssignment[]) => {
    setAssignments(list);
    setSelectedPairKey((prev) => {
      if (prev && list.some((a) => `${a.classId}:${a.subjectId}` === prev)) {
        return prev;
      }
      return list.length > 0 ? `${list[0].classId}:${list[0].subjectId}` : '';
    });
  }, []);

  const refreshAuth = useCallback(async () => {
    const token = getToken();
    if (!token) {
      setAuthChecked(true);
      return;
    }
    try {
      const res = await apiFetch<{
        user: AuthUser;
        assignments: AuthAssignment[];
      }>('/api/auth/me');
      setUser(res.user);
      applyAssignments(res.assignments);
    } catch {
      setToken(null);
      setUser(null);
      setAssignments([]);
    } finally {
      setAuthChecked(true);
    }
  }, [applyAssignments]);

  useEffect(() => {
    refreshAuth();
  }, [refreshAuth]);

  const loadWorkspace = useCallback(async (classId: number, subjectId: number) => {
    setLoadingWorkspace(true);
    try {
      const data = await apiFetch<AppState>(
        `/api/workspace?classId=${classId}&subjectId=${subjectId}`
      );
      setWorkspace(data);
    } catch {
      setWorkspace(null);
    } finally {
      setLoadingWorkspace(false);
    }
  }, []);

  useEffect(() => {
    if (!user || !selectedAssignment) {
      setWorkspace(null);
      return;
    }
    loadWorkspace(selectedAssignment.classId, selectedAssignment.subjectId);
  }, [user, selectedAssignment, loadWorkspace]);

  const handleLogout = () => {
    setToken(null);
    setUser(null);
    setAssignments([]);
    setWorkspace(null);
    setSelectedPairKey('');
    setActiveTab('formatif');
  };

  const handleFormatifChange = (
    studentId: string,
    tpIdx: number,
    val: number | null
  ) => {
    if (!selectedAssignment) return;
    setWorkspace((prev) => {
      if (!prev) return prev;
      const current = prev.formatif[studentId]
        ? [...prev.formatif[studentId]]
        : Array(20).fill(null);
      current[tpIdx] = val;
      return {
        ...prev,
        formatif: { ...prev.formatif, [studentId]: current },
      };
    });
    apiFetch('/api/workspace/formatif', {
      method: 'PUT',
      body: JSON.stringify({
        classId: selectedAssignment.classId,
        subjectId: selectedAssignment.subjectId,
        studentId,
        tpIdx,
        score: val,
      }),
    }).catch(() => {});
  };

  const handleSumatifChange = (
    studentId: string,
    target: { type: 'lm'; lmIdx: number } | { type: 'sas' },
    field: keyof SumatifComponentScore,
    val: number | null
  ) => {
    if (!selectedAssignment) return;
    let updatedComp: SumatifComponentScore = { tes: null, nonTes: null, sikap: null };
    const scope = target.type === 'lm' ? `LM${target.lmIdx + 1}` : 'SAS';

    setWorkspace((prev) => {
      if (!prev) return prev;
      const existing = prev.sumatif[studentId] ?? createEmptySumatif();
      if (target.type === 'lm') {
        const nextLms = existing.lms.map((lm, idx) => {
          if (idx !== target.lmIdx) return lm;
          updatedComp = { ...lm, [field]: val };
          return updatedComp;
        });
        return {
          ...prev,
          sumatif: {
            ...prev.sumatif,
            [studentId]: { ...existing, lms: nextLms },
          },
        };
      }
      updatedComp = { ...existing.sas, [field]: val };
      return {
        ...prev,
        sumatif: {
          ...prev.sumatif,
          [studentId]: { ...existing, sas: updatedComp },
        },
      };
    });

    apiFetch('/api/workspace/sumatif', {
      method: 'PUT',
      body: JSON.stringify({
        classId: selectedAssignment.classId,
        subjectId: selectedAssignment.subjectId,
        studentId,
        scope,
        tes: updatedComp.tes ?? null,
        nonTes: updatedComp.nonTes ?? null,
        sikap: updatedComp.sikap ?? null,
      }),
    }).catch(() => {});
  };

  const handleFormulaChange = (formula: FormulaConfig) => {
    setWorkspace((prev) => (prev ? { ...prev, formula } : prev));
    apiFetch('/api/workspace/formula', {
      method: 'PUT',
      body: JSON.stringify({ formula }),
    }).catch(() => {});
  };

  const handleHadirChange = (
    studentId: string,
    meetingIdx: number,
    status: AttendanceStatus
  ) => {
    if (!selectedAssignment) return;
    setWorkspace((prev) => {
      if (!prev) return prev;
      const current = prev.hadir[studentId]
        ? [...prev.hadir[studentId]]
        : Array(30).fill('');
      current[meetingIdx] = status;
      return {
        ...prev,
        hadir: { ...prev.hadir, [studentId]: current },
      };
    });
    apiFetch('/api/workspace/hadir', {
      method: 'PUT',
      body: JSON.stringify({
        classId: selectedAssignment.classId,
        subjectId: selectedAssignment.subjectId,
        studentId,
        meetingIdx,
        status,
      }),
    }).catch(() => {});
  };

  const handleMarkAllPresent = (meetingIdx: number) => {
    if (!selectedAssignment) return;
    setWorkspace((prev) => {
      if (!prev) return prev;
      const nextHadir = { ...prev.hadir };
      for (const st of prev.students) {
        const row = nextHadir[st.id]
          ? [...nextHadir[st.id]]
          : Array(30).fill('');
        row[meetingIdx] = 'H';
        nextHadir[st.id] = row;
      }
      return { ...prev, hadir: nextHadir };
    });
    apiFetch('/api/workspace/hadir/mark-all', {
      method: 'PUT',
      body: JSON.stringify({
        classId: selectedAssignment.classId,
        subjectId: selectedAssignment.subjectId,
        meetingIdx,
        status: 'H',
      }),
    }).catch(() => {});
  };

  const paiPpActive = Boolean(
    selectedAssignment?.isPaipp ||
      (workspace && isPaiPpSubject(workspace.metadata.subjectName))
  );

  useEffect(() => {
    if (
      user?.role === 'guru' &&
      !paiPpActive &&
      activeTab === 'sumatif-paipp'
    ) {
      setActiveTab('sumatif');
    }
  }, [user?.role, paiPpActive, activeTab]);

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">
        Memuat aplikasi...
      </div>
    );
  }

  if (!user) {
    return (
      <LoginView
        onSuccess={(u, list) => {
          setUser(u);
          applyAssignments(list);
          setActiveTab(u.role === 'admin' && list.length === 0 ? 'master' : 'formatif');
        }}
      />
    );
  }

  const tabs: {
    id: ModuleTab;
    label: string;
    short: string;
    icon: React.ReactNode;
    badge?: string;
    adminOnly?: boolean;
    nonPaippOnlyForGuru?: boolean;
    paippOnlyForGuru?: boolean;
  }[] = [
    {
      id: 'formatif',
      label: 'Daftar Nilai Formatif',
      short: 'Formatif',
      icon: <ClipboardList className="w-4 h-4" />,
    },
    {
      id: 'sumatif',
      label: 'Daftar Nilai Sumatif',
      short: 'Sumatif',
      icon: <BookOpenCheck className="w-4 h-4" />,
      nonPaippOnlyForGuru: true,
    },
    {
      id: 'sumatif-paipp',
      label: 'Daftar Nilai Sumatif PAI-PP',
      short: 'Sumatif PAI-PP',
      icon: <ShieldCheck className="w-4 h-4" />,
      badge: paiPpActive ? 'Aktif' : 'PAI & PP',
      paippOnlyForGuru: true,
    },
    {
      id: 'hadir',
      label: 'Daftar Hadir',
      short: 'Daftar Hadir',
      icon: <CalendarCheck className="w-4 h-4" />,
    },
    {
      id: 'cover',
      label: 'Cetak Cover',
      short: 'Cetak Cover',
      icon: <BookMarked className="w-4 h-4" />,
    },
    {
      id: 'master',
      label: 'Kelola Admin',
      short: 'Admin',
      icon: <Settings className="w-4 h-4" />,
      adminOnly: true,
    },
  ];

  const visibleTabs = tabs
    .filter(
      (t) =>
        (!t.adminOnly || user.role === 'admin') &&
        (!t.paippOnlyForGuru || user.role === 'admin' || paiPpActive) &&
        (!t.nonPaippOnlyForGuru || user.role === 'admin' || !paiPpActive)
    )
    .map((t, idx) => ({
      ...t,
      displayLabel: t.adminOnly ? t.label : `${idx + 1}. ${t.label}`,
    }));

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Left Collapsible Sidebar */}
      <aside
        className={`no-print bg-white border-r border-slate-200 flex flex-col justify-between sticky top-0 h-screen transition-all duration-200 shrink-0 z-30 ${
          sidebarCollapsed ? 'w-16' : 'w-64'
        }`}
      >
        <div className="flex flex-col flex-1 overflow-y-auto">
          {/* Brand + Collapse Toggle */}
          <div className="h-14 px-3 border-b border-slate-200 flex items-center justify-between gap-2">
            {!sidebarCollapsed && (
              <div className="flex items-center gap-2 min-w-0">
                <img
                  src="/logo.png"
                  alt="Logo SMP Negeri 1 Sampang"
                  className="w-8 h-8 object-contain shrink-0"
                />
                <div className="truncate">
                  <div className="text-xs font-bold text-slate-900 truncate">
                    Daftar Nilai
                  </div>
                  <div className="text-[10px] text-slate-500 truncate">
                    SMPN 1 Sampang
                  </div>
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              className={`p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors ${
                sidebarCollapsed ? 'mx-auto' : ''
              }`}
              title={sidebarCollapsed ? 'Perbesar menu' : 'Perkecil menu'}
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* Menu Items */}
          <nav className="p-2 space-y-1 flex-1">
            {visibleTabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  title={tab.displayLabel}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                    sidebarCollapsed ? 'justify-center' : 'justify-between'
                  } ${
                    active
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className="shrink-0">{tab.icon}</span>
                    {!sidebarCollapsed && (
                      <span className="truncate">{tab.displayLabel}</span>
                    )}
                  </span>
                  {!sidebarCollapsed && tab.badge && (
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded-full shrink-0 ${
                        active
                          ? 'bg-blue-500 text-white'
                          : paiPpActive
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer: User & Logout */}
        <div className="p-2 border-t border-slate-200 space-y-1.5">
          {!sidebarCollapsed && (
            <div className="px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-100">
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-semibold text-slate-800 truncate">
                  {user.fullName}
                </span>
                <span
                  className={`text-[9px] font-semibold px-1.5 py-0.5 rounded-full shrink-0 ${
                    user.role === 'admin'
                      ? 'bg-purple-100 text-purple-700'
                      : 'bg-blue-100 text-blue-700'
                  }`}
                >
                  {user.role === 'admin' ? 'ADMIN' : 'GURU'}
                </span>
              </div>
              <div className="text-[10px] text-slate-500 truncate">
                @{user.username}
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            title="Keluar"
            className="w-full flex items-center justify-center gap-2 rounded-lg border border-slate-200 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            {!sidebarCollapsed && <span>Keluar</span>}
          </button>
        </div>
      </aside>

      {/* Right Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Slim Top Bar for Class & Subject Selector */}
        <header className="no-print h-14 bg-white border-b border-slate-200 px-4 flex items-center justify-between gap-3 sticky top-0 z-20">
          <div className="text-xs font-semibold text-slate-700 truncate">
            {visibleTabs.find((t) => t.id === activeTab)?.displayLabel}
          </div>

          {assignments.length > 0 && (
            <div className="flex items-center gap-2">
              <span className="hidden sm:inline text-xs text-slate-500">
                Kelas & Mapel:
              </span>
              <select
                value={selectedPairKey}
                onChange={(e) => setSelectedPairKey(e.target.value)}
                className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 focus:border-blue-500 focus:outline-none"
              >
                {assignments.map((a) => (
                  <option
                    key={`${a.classId}:${a.subjectId}`}
                    value={`${a.classId}:${a.subjectId}`}
                  >
                    Kelas {a.className} — {a.subjectName}
                  </option>
                ))}
              </select>
            </div>
          )}
        </header>

        {/* Main Content */}
        <main className="flex-1 w-full p-4 sm:p-5 print:p-0">
        {activeTab === 'master' && user.role === 'admin' ? (
          <AdminPanel
            onDataChanged={() => {
              refreshAuth();
              if (selectedAssignment) {
                loadWorkspace(
                  selectedAssignment.classId,
                  selectedAssignment.subjectId
                );
              }
            }}
          />
        ) : assignments.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-600">
            Akun Anda belum memiliki penugasan kelas & mata pelajaran. Silakan hubungi Admin.
          </div>
        ) : loadingWorkspace || !workspace ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Memuat data nilai...
          </div>
        ) : (
          <>
            {activeTab === 'formatif' && (
              <FormatifView
                state={workspace}
                onChangeScore={handleFormatifChange}
              />
            )}
            {activeTab === 'sumatif' &&
              (user.role === 'admin' || !paiPpActive) && (
                <SumatifView
                  state={workspace}
                  includeSikap={false}
                  onChangeScore={handleSumatifChange}
                  onChangeFormula={handleFormulaChange}
                />
              )}
            {activeTab === 'sumatif-paipp' &&
              (user.role === 'admin' || paiPpActive) && (
                <SumatifView
                  state={workspace}
                  includeSikap={true}
                  onChangeScore={handleSumatifChange}
                  onChangeFormula={handleFormulaChange}
                />
              )}
            {activeTab === 'hadir' && (
              <HadirView
                state={workspace}
                onChangeStatus={handleHadirChange}
                onMarkAllPresent={handleMarkAllPresent}
              />
            )}
            {activeTab === 'cover' && (
              <CoverView
                state={workspace}
                allTeacherSubjects={assignments.map((a) => a.subjectName)}
              />
            )}
          </>
        )}
        </main>
      </div>
    </div>
  );
}

export default App;
