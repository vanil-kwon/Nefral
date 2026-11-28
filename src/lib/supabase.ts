const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;
const SESSION_KEY = 'nefral-auth-session';

export type AuthUser = {
  id: string;
  email?: string;
  user_metadata?: Record<string, unknown>;
};

export type AuthSession = {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  user: AuthUser;
};

type AuthResponse = {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  expires_at?: number;
  user?: AuthUser;
};

function ensureConfig() {
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    throw new Error('NEFRAL пока не подключён к Supabase. Проверь настройки приложения.');
  }
}

function saveSession(data: AuthResponse): AuthSession {
  if (!data.access_token || !data.refresh_token || !data.user) {
    throw new Error('Supabase не вернул данные сессии. Попробуй войти ещё раз.');
  }
  const session: AuthSession = {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: data.expires_at ?? Math.floor(Date.now() / 1000) + (data.expires_in ?? 3600),
    user: data.user,
  };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

function readSession(): AuthSession | null {
  try {
    const value = localStorage.getItem(SESSION_KEY);
    return value ? JSON.parse(value) as AuthSession : null;
  } catch {
    localStorage.removeItem(SESSION_KEY);
    return null;
  }
}

async function api<T>(path: string, options: {
  method?: string;
  body?: unknown;
  token?: string;
  prefer?: string;
} = {}): Promise<T> {
  ensureConfig();
  const response = await fetch(`${SUPABASE_URL}${path}`, {
    method: options.method ?? 'GET',
    headers: {
      apikey: SUPABASE_KEY!,
      'Content-Type': 'application/json',
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      ...(options.prefer ? { Prefer: options.prefer } : {}),
    },
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });
  const result = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    const message = result?.msg || result?.message || result?.error_description || result?.error || 'Не удалось связаться с Supabase.';
    throw new Error(message);
  }
  return result as T;
}

export async function refreshSession(session: AuthSession): Promise<AuthSession | null> {
  try {
    const data = await api<AuthResponse>('/auth/v1/token?grant_type=refresh_token', {
      method: 'POST',
      body: { refresh_token: session.refresh_token },
    });
    return saveSession(data);
  } catch {
    localStorage.removeItem(SESSION_KEY);
    return null;
  }
}

export async function getSession(): Promise<AuthSession | null> {
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const accessToken = hash.get('access_token');
  const refreshToken = hash.get('refresh_token');
  if (accessToken && refreshToken) {
    try {
      const user = await api<AuthUser>('/auth/v1/user', { token: accessToken });
      const session = saveSession({
        access_token: accessToken,
        refresh_token: refreshToken,
        expires_in: Number(hash.get('expires_in') || 3600),
        user,
      });
      window.history.replaceState({}, document.title, window.location.pathname + window.location.search);
      return session;
    } catch {
      window.history.replaceState({}, document.title, window.location.pathname + window.location.search);
    }
  }

  const stored = readSession();
  if (!stored) return null;
  if (stored.expires_at <= Math.floor(Date.now() / 1000) + 60) {
    return refreshSession(stored);
  }
  try {
    const user = await api<AuthUser>('/auth/v1/user', { token: stored.access_token });
    const updated = { ...stored, user };
    localStorage.setItem(SESSION_KEY, JSON.stringify(updated));
    return updated;
  } catch {
    return refreshSession(stored);
  }
}

export async function refreshIfNeeded(): Promise<AuthSession | null> {
  const stored = readSession();
  if (!stored) return null;
  if (stored.expires_at <= Math.floor(Date.now() / 1000) + 90) {
    return refreshSession(stored);
  }
  return stored;
}

export async function signUp(email: string, password: string, displayName: string): Promise<AuthSession | null> {
  const redirectTo = `${window.location.origin}${window.location.pathname}`;
  const data = await api<AuthResponse>(
    `/auth/v1/signup?redirect_to=${encodeURIComponent(redirectTo)}`,
    { method: 'POST', body: { email, password, data: { display_name: displayName } } },
  );
  if (data.access_token) return saveSession(data);
  return null;
}

export async function signIn(email: string, password: string): Promise<AuthSession> {
  const data = await api<AuthResponse>('/auth/v1/token?grant_type=password', {
    method: 'POST',
    body: { email, password },
  });
  return saveSession(data);
}

export async function signOut(session: AuthSession): Promise<void> {
  try {
    await api('/auth/v1/logout', { method: 'POST', token: session.access_token });
  } finally {
    localStorage.removeItem(SESSION_KEY);
  }
}

export async function ensureProfile(session: AuthSession): Promise<void> {
  const displayName = String(session.user.user_metadata?.display_name || session.user.email?.split('@')[0] || 'NEFRAL');
  await api('/rest/v1/profiles?on_conflict=id', {
    method: 'POST',
    token: session.access_token,
    prefer: 'resolution=merge-duplicates,return=minimal',
    body: {
      id: session.user.id,
      email: session.user.email || '',
      display_name: displayName,
      updated_at: new Date().toISOString(),
    },
  });
}
