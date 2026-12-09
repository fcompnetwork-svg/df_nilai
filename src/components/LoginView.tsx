import React, { useState } from 'react';
import { Lock, LogIn, User } from 'lucide-react';
import { apiFetch, setToken } from '../api/client';

export interface AuthAssignment {
  id?: number;
  subjectId: number;
  subjectName: string;
  isPaipp: number;
  classId: number;
  className: string;
}

export interface AuthUser {
  id: number;
  username: string;
  role: 'admin' | 'guru';
  fullName: string;
  nip: string;
}

interface LoginViewProps {
  onSuccess: (user: AuthUser, assignments: AuthAssignment[]) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ onSuccess }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{
        token: string;
        user: AuthUser;
        assignments: AuthAssignment[];
      }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });
      setToken(res.token);
      onSuccess(res.user, res.assignments);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal login.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-blue-50 to-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-lg border border-slate-200 p-7 space-y-6">
        <div className="text-center space-y-2">
          <img
            src="/logo.png"
            alt="Logo SMP Negeri 1 Sampang"
            className="mx-auto w-16 h-16 object-contain"
          />
          <h1 className="text-xl font-bold text-slate-900">
            Sistem Daftar Nilai & Daftar Hadir
          </h1>
          <p className="text-xs text-slate-500">
            SMP Negeri 1 Sampang • Silakan masuk dengan akun Admin atau Guru
          </p>
        </div>

        {error && (
          <div className="rounded-lg bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Username
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Masukkan username"
                className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan password"
                className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white py-2.5 text-sm font-semibold transition-colors"
          >
            <LogIn className="w-4 h-4" />
            {loading ? 'Memeriksa...' : 'Masuk'}
          </button>
        </form>

        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-[11px] text-slate-600 space-y-1">
          <div className="font-semibold text-slate-700">Akun Default Awal:</div>
          <div>
            • <strong>Admin</strong>: username <code>admin</code> / password{' '}
            <code>admin123</code>
          </div>
          <div>
            • <strong>Contoh Guru</strong>: username <code>idris</code> / password{' '}
            <code>guru123</code>
          </div>
        </div>
      </div>
    </div>
  );
};

