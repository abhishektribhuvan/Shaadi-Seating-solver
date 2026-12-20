import { create } from 'zustand';
import { apiClient, isCloudConfigured } from '../api/client';

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  storageMode: 'local' | 'cloud';
}

export interface ProjectMeta {
  id: string;
  name: string;
  eventDate: string;
  updatedAt: string;
  template: 'default' | 'empty';
}

interface StoredAccount {
  id: string;
  email: string;
  fullName: string;
  password: string;
}

interface AuthState {
  user: UserProfile | null;
  projects: ProjectMeta[];
  activeProjectId: string | null;
  authError: string | null;

  signIn: (email: string, password: string) => boolean;
  signUp: (fullName: string, email: string, password: string) => boolean;
  continueLocal: () => void;
  signOut: () => void;

  createProject: (name: string, template: 'default' | 'empty', eventDate?: string) => string;
  openProject: (projectId: string) => void;
  closeProject: () => void;
  deleteProject: (projectId: string) => void;
  touchProjectMeta: (projectId: string, name?: string) => void;
}

const USERS_KEY = 'shaadi_accounts_v1';
const SESSION_KEY = 'shaadi_active_session_v1';
const uid = (p: string) => `${p}_${Math.random().toString(36).slice(2, 9)}`;

function loadAccounts(): StoredAccount[] {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    return raw ? (JSON.parse(raw) as StoredAccount[]) : [];
  } catch {
    return [];
  }
}

function saveAccounts(accs: StoredAccount[]) {
  localStorage.setItem(USERS_KEY, JSON.stringify(accs));
}

function projectsKey(userId: string) {
  return `shaadi_u_${userId}_projects_v1`;
}

export function projectDataKey(userId: string, projectId: string) {
  return `shaadi_u_${userId}_proj_${projectId}_v1`;
}

function loadUserProjects(userId: string): ProjectMeta[] {
  try {
    const raw = localStorage.getItem(projectsKey(userId));
    if (raw) return JSON.parse(raw) as ProjectMeta[];
  } catch {
    // ignore
  }
  return [
    {
      id: 'proj_demo_sharma',
      name: 'Sharma & Verma Wedding',
      eventDate: '2026-12-28',
      updatedAt: new Date().toLocaleDateString(),
      template: 'default',
    },
  ];
}

function saveUserProjects(userId: string, projects: ProjectMeta[]) {
  localStorage.setItem(projectsKey(userId), JSON.stringify(projects));
}

function loadInitialSession(): { user: UserProfile | null; projects: ProjectMeta[] } {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (raw) {
      const user = JSON.parse(raw) as UserProfile;
      return { user, projects: loadUserProjects(user.id) };
    }
  } catch {
    // ignore
  }
  return { user: null, projects: [] };
}

const initial = loadInitialSession();

export const useAuthStore = create<AuthState>((set, get) => ({
  user: initial.user,
  projects: initial.projects,
  activeProjectId: null,
  authError: null,

  signIn: (email, password) => {
    const cleanEmail = email.trim().toLowerCase();
    const acc = loadAccounts().find(
      (a) => a.email.toLowerCase() === cleanEmail && a.password === password
    );
    if (!acc) {
      set({ authError: 'Invalid email or password' });
      return false;
    }
    const user: UserProfile = {
      id: acc.id,
      email: acc.email,
      fullName: acc.fullName,
      storageMode: isCloudConfigured() ? 'cloud' : 'local',
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    const projects = loadUserProjects(user.id);
    saveUserProjects(user.id, projects);
    set({ user, projects, authError: null, activeProjectId: null });
    return true;
  },

  signUp: (fullName, email, password) => {
    const cleanEmail = email.trim().toLowerCase();
    if (!fullName.trim() || !cleanEmail || password.length < 4) {
      set({ authError: 'Enter name, valid email, and password (4+ chars)' });
      return false;
    }
    const accounts = loadAccounts();
    if (accounts.some((a) => a.email.toLowerCase() === cleanEmail)) {
      set({ authError: 'An account with this email already exists' });
      return false;
    }
    const newAcc: StoredAccount = {
      id: uid('usr'),
      email: cleanEmail,
      fullName: fullName.trim(),
      password,
    };
    saveAccounts([...accounts, newAcc]);
    const user: UserProfile = {
      id: newAcc.id,
      email: newAcc.email,
      fullName: newAcc.fullName,
      storageMode: isCloudConfigured() ? 'cloud' : 'local',
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    const projects = loadUserProjects(user.id);
    saveUserProjects(user.id, projects);
    set({ user, projects, authError: null, activeProjectId: null });
    return true;
  },

  continueLocal: () => {
    const user: UserProfile = {
      id: 'local_guest',
      email: 'local@device',
      fullName: 'Local Planner',
      storageMode: 'local',
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    const projects = loadUserProjects(user.id);
    saveUserProjects(user.id, projects);
    set({ user, projects, authError: null, activeProjectId: null });
  },

  signOut: () => {
    localStorage.removeItem(SESSION_KEY);
    set({ user: null, projects: [], activeProjectId: null, authError: null });
  },

  createProject: (name, template, eventDate = '') => {
    const u = get().user;
    if (!u) return '';
    const id = uid('proj');
    const meta: ProjectMeta = {
      id,
      name: name.trim() || 'Untitled Wedding',
      eventDate,
      updatedAt: new Date().toLocaleDateString(),
      template,
    };
    const next = [meta, ...get().projects];
    saveUserProjects(u.id, next);
    set({ projects: next, activeProjectId: id });
    if (u.storageMode === 'cloud' && isCloudConfigured()) {
      apiClient.createEvent(meta.name).catch(() => {});
    }
    return id;
  },

  openProject: (projectId) => set({ activeProjectId: projectId }),
  closeProject: () => set({ activeProjectId: null }),

  deleteProject: (projectId) => {
    const u = get().user;
    if (!u) return;
    localStorage.removeItem(projectDataKey(u.id, projectId));
    const next = get().projects.filter((p) => p.id !== projectId);
    saveUserProjects(u.id, next);
    set({
      projects: next,
      activeProjectId: get().activeProjectId === projectId ? null : get().activeProjectId,
    });
  },

  touchProjectMeta: (projectId, name) => {
    const u = get().user;
    if (!u) return;
    const next = get().projects.map((p) =>
      p.id === projectId
        ? {
            ...p,
            name: name ?? p.name,
            updatedAt: new Date().toLocaleDateString(),
          }
        : p
    );
    saveUserProjects(u.id, next);
    set({ projects: next });
  },
}));
