import React, { useState } from 'react';
import {
  Plus,
  FolderOpen,
  Trash2,
  LogOut,
  Cloud,
  HardDrive,
  LayoutTemplate,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';

interface HomeDashboardProps {
  onOpenProject: (projectId: string, template: 'default' | 'empty', name: string) => void;
}

export const HomeDashboard: React.FC<HomeDashboardProps> = ({ onOpenProject }) => {
  const {
    user,
    projects,
    authError,
    signIn,
    signUp,
    continueLocal,
    signOut,
    createProject,
    deleteProject,
  } = useAuthStore();

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [newProjName, setNewProjName] = useState('');
  const [newProjDate, setNewProjDate] = useState('');

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 shadow-xl p-7 space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold text-base shadow-sm">
              SS
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900 leading-tight">
                Shaadi Seating Solver
              </h1>
              <p className="text-xs text-slate-500">
                Wedding Venue Designer & Smart Seating Optimizer
              </p>
            </div>
          </div>

          <div className="flex bg-slate-100 p-1 rounded-lg">
            <button
              onClick={() => setMode('signin')}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-all ${
                mode === 'signin' ? 'bg-white shadow-xs text-slate-900' : 'text-slate-500'
              }`}
            >
              Sign In
            </button>
            <button
              onClick={() => setMode('signup')}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-all ${
                mode === 'signup' ? 'bg-white shadow-xs text-slate-900' : 'text-slate-500'
              }`}
            >
              Create Account
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (mode === 'signin') signIn(email, password);
              else signUp(fullName, email, password);
            }}
            className="space-y-3"
          >
            {mode === 'signup' && (
              <div>
                <label className="text-xs font-medium text-slate-600 block mb-1">Full Name</label>
                <input
                  required
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                  placeholder="e.g., Abhishek Sharma"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>
            )}
            <div>
              <label className="text-xs font-medium text-slate-600 block mb-1">Email</label>
              <input
                type="email"
                required
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 block mb-1">Password</label>
              <input
                type="password"
                required
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            {authError && (
              <div className="text-xs text-rose-600 bg-rose-50 border border-rose-200 px-3 py-2 rounded-lg">
                {authError}
              </div>
            )}

            <button
              type="submit"
              className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold transition-colors"
            >
              {mode === 'signin' ? 'Sign In to Workspace' : 'Create Account & Start'}
            </button>
          </form>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200" />
            </div>
            <div className="relative flex justify-center text-[11px]">
              <span className="bg-white px-2 text-slate-400">or</span>
            </div>
          </div>

          <button
            onClick={continueLocal}
            className="w-full py-2 border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-medium flex items-center justify-center gap-2"
          >
            <HardDrive className="w-3.5 h-3.5 text-slate-500" />
            Continue on This Device (No Account Needed)
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Header */}
      <header className="h-14 bg-white border-b border-slate-200 px-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center font-bold text-xs">
            SS
          </div>
          <div>
            <span className="text-sm font-bold text-slate-900">Shaadi Seating Solver</span>
            <span className="ml-2 text-[11px] text-slate-400">Professional Venue & Seating Studio</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-medium flex items-center gap-1.5 ${
              user.storageMode === 'cloud'
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            {user.storageMode === 'cloud' ? (
              <>
                <Cloud className="w-3.5 h-3.5" /> Cloud Synced
              </>
            ) : (
              <>
                <HardDrive className="w-3.5 h-3.5" /> Saved on Device
              </>
            )}
          </span>
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
            <UserCheck className="w-4 h-4 text-indigo-600" />
            <span>{user.fullName}</span>
          </div>
          <button
            onClick={signOut}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs text-slate-600 flex items-center gap-1"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </header>

      {/* Main Dashboard */}
      <main className="flex-1 max-w-5xl w-full mx-auto p-8 space-y-8">
        {/* Create New Event Section */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
          <h2 className="text-sm font-bold text-slate-800">Start a New Wedding Venue</h2>
          <div className="flex flex-wrap gap-3">
            <input
              className="flex-1 min-w-[220px] px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
              placeholder="Wedding Event Name (e.g., Kapoor Reception)"
              value={newProjName}
              onChange={(e) => setNewProjName(e.target.value)}
            />
            <input
              type="date"
              className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
              value={newProjDate}
              onChange={(e) => setNewProjDate(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <button
              onClick={() => {
                const name = newProjName.trim() || 'New Empty Venue';
                const id = createProject(name, 'empty', newProjDate);
                if (id) onOpenProject(id, 'empty', name);
              }}
              className="p-4 rounded-xl border-2 border-dashed border-indigo-200 hover:border-indigo-500 hover:bg-indigo-50/40 text-left transition-all flex items-start gap-3"
            >
              <div className="p-2.5 rounded-lg bg-indigo-100 text-indigo-700 shrink-0">
                <Plus className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-bold text-slate-900">
                  Empty Template (Usable + VIP Area)
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Start with a clean hall, stage, usable area, and VIP zone—ideal for importing your guest CSV and running Auto Arrange.
                </div>
              </div>
            </button>

            <button
              onClick={() => {
                const name = newProjName.trim() || 'Grand Ballroom Event';
                const id = createProject(name, 'default', newProjDate);
                if (id) onOpenProject(id, 'default', name);
              }}
              className="p-4 rounded-xl border border-slate-200 hover:border-indigo-400 hover:bg-slate-50 text-left transition-all flex items-start gap-3"
            >
              <div className="p-2.5 rounded-lg bg-amber-100 text-amber-700 shrink-0">
                <LayoutTemplate className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-bold text-slate-900">
                  Sample Ballroom Template
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Pre-built ballroom with Mandap stage, Sangeet dance floor, pillars, central aisle, and sample tables.
                </div>
              </div>
            </button>
          </div>
        </section>

        {/* Saved Projects */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-800">
              Your Wedding Projects ({projects.length})
            </h2>
            <span className="text-[11px] text-slate-400 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-indigo-500" /> Preferences & guest lists saved automatically
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {projects.map((p) => (
              <div
                key={p.id}
                className="bg-white rounded-xl border border-slate-200 hover:border-indigo-300 shadow-xs p-4 flex flex-col justify-between gap-4 transition-all"
              >
                <div>
                  <div className="text-xs font-bold text-slate-900 truncate">{p.name}</div>
                  <div className="text-[11px] text-slate-400 mt-1">
                    {p.eventDate ? `Event: ${p.eventDate} • ` : ''}Updated {p.updatedAt}
                  </div>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <button
                    onClick={() => onOpenProject(p.id, p.template, p.name)}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium flex items-center gap-1.5"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    Open Designer
                  </button>
                  <button
                    onClick={() => deleteProject(p.id)}
                    title="Delete project"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
};
