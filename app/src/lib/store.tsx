import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, type Profile } from './api';
import { currentUser, signOut as authSignOut, type AuthUser } from './auth';

interface Session {
  ready: boolean;
  user: AuthUser | null;
  profile: Profile;
  profileLoaded: boolean;
  languages: { code: string; name: string }[];
  setUser: (u: AuthUser | null) => void;
  refresh: () => Promise<void>;
  saveProfile: (patch: Partial<Profile>) => Promise<Profile>;
  signOut: () => Promise<void>;
  toast: (msg: string) => void;
  toastMsg: string | null;
}

const Ctx = createContext<Session | null>(null);
const LOCAL_PROFILE = 'ah.profile.cache';

export function SessionProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<Profile>(() => {
    try {
      return JSON.parse(localStorage.getItem(LOCAL_PROFILE) ?? '{}');
    } catch {
      return {};
    }
  });
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [languages, setLanguages] = useState<{ code: string; name: string }[]>([]);
  const [toastMsg, setToast] = useState<string | null>(null);

  const toast = useCallback((m: string) => {
    setToast(m);
    window.setTimeout(() => setToast((cur) => (cur === m ? null : cur)), 3200);
  }, []);

  const refresh = useCallback(async () => {
    const res = await api.profile();
    setProfile(res.profile);
    setLanguages(res.languages);
    localStorage.setItem(LOCAL_PROFILE, JSON.stringify(res.profile));
    setProfileLoaded(true);
  }, []);

  useEffect(() => {
    currentUser()
      .then(async (u) => {
        setUser(u);
        if (u) await refresh().catch(() => setProfileLoaded(true));
      })
      .finally(() => setReady(true));
  }, [refresh]);

  useEffect(() => {
    if (user && !profileLoaded) refresh().catch(() => setProfileLoaded(true));
  }, [user, profileLoaded, refresh]);

  // Accessibility preferences apply app-wide.
  useEffect(() => {
    const a = profile.accessibility ?? {};
    const root = document.documentElement;
    root.classList.toggle('reduce-motion', !!a.reducedMotion);
    root.classList.toggle('larger-text', !!a.largerText);
    root.classList.toggle('high-contrast', !!a.highContrast);
    root.lang = (profile.language ?? 'en').split('-')[0];
  }, [profile.accessibility, profile.language]);

  const saveProfile = useCallback(async (patch: Partial<Profile>) => {
    setProfile((p) => ({ ...p, ...patch, voice: { ...p.voice, ...patch.voice }, accessibility: { ...p.accessibility, ...patch.accessibility } }));
    const res = await api.saveProfile(patch);
    setProfile(res.profile);
    localStorage.setItem(LOCAL_PROFILE, JSON.stringify(res.profile));
    return res.profile;
  }, []);

  const signOut = useCallback(async () => {
    await authSignOut();
    localStorage.removeItem(LOCAL_PROFILE);
    setUser(null);
    setProfile({});
    setProfileLoaded(false);
  }, []);

  const value = useMemo(
    () => ({ ready, user, profile, profileLoaded, languages, setUser, refresh, saveProfile, signOut, toast, toastMsg }),
    [ready, user, profile, profileLoaded, languages, refresh, saveProfile, signOut, toast, toastMsg],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useSession outside provider');
  return c;
}

export function greeting(d = new Date()) {
  const h = d.getHours();
  if (h < 5) return 'Still up';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  if (h < 21) return 'Good evening';
  return 'Hello, night owl';
}

export function localDay(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const MOODS: Record<string, { emoji: string; label: string; color: string }> = {
  bright: { emoji: '☀️', label: 'Bright', color: '#FFE08A' },
  calm: { emoji: '🌿', label: 'Calm', color: '#BDEED6' },
  tender: { emoji: '🌸', label: 'Tender', color: '#FFD8CE' },
  mixed: { emoji: '⛅', label: 'Mixed', color: '#BCDCFF' },
  heavy: { emoji: '🌧️', label: 'Heavy', color: '#C9B4FF' },
};
