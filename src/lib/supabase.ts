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


export type UserProfile = { display_name: string; avatar_path: string | null };
export async function getProfile(session: AuthSession): Promise<UserProfile> {
 const rows = await api<UserProfile[]>('/rest/v1/profiles?select=display_name,avatar_path&id=eq.' + encodeURIComponent(session.user.id), { token: session.access_token });
 return rows[0] || { display_name: String(session.user.user_metadata?.display_name || ''), avatar_path: null };
}
export async function updateProfile(session: AuthSession, displayName: string, avatarPath?: string): Promise<void> {
 await api('/rest/v1/profiles?id=eq.' + encodeURIComponent(session.user.id), { method: 'PATCH', token: session.access_token, prefer: 'return=minimal', body: { display_name: displayName, ...(avatarPath !== undefined ? { avatar_path: avatarPath } : {}), updated_at: new Date().toISOString() } });
}
export function getAvatarUrl(path: string | null): string {
 return path ? SUPABASE_URL + '/storage/v1/object/public/avatars/' + path.split('/').map(encodeURIComponent).join('/') : '';
}
export async function uploadAvatar(session: AuthSession, file: File): Promise<string> {
 ensureConfig();
 if (!['image/jpeg','image/png','image/webp'].includes(file.type)) throw new Error('Выбери изображение JPG, PNG или WebP.');
 if (file.size > 3 * 1024 * 1024) throw new Error('Размер изображения должен быть не больше 3 МБ.');
 const extension = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
 const path = session.user.id + '/' + Date.now() + '.' + extension;
 const response = await fetch(SUPABASE_URL + '/storage/v1/object/avatars/' + path, { method: 'POST', headers: { apikey: SUPABASE_KEY!, Authorization: 'Bearer ' + session.access_token, 'Content-Type': file.type, 'x-upsert': 'false' }, body: file });
 if (!response.ok) { const result = await response.json().catch(() => null); throw new Error(result?.message || result?.error || 'Не удалось загрузить аватар.'); }
 return path;
}

export type UploadedStudioVideo = { path: string; url: string };
export function getStudioVideoUrl(path: string): string {
 ensureConfig();
 return SUPABASE_URL + '/storage/v1/object/public/studio-videos/' + path.split('/').map(encodeURIComponent).join('/');
}
export async function uploadStudioVideo(session: AuthSession, studio: StudioRecord, file: File, onProgress: (percent: number) => void): Promise<UploadedStudioVideo> {
 ensureConfig();
 const allowed = ['video/mp4', 'video/webm', 'video/quicktime'];
 if (!allowed.includes(file.type)) throw new Error('Поддерживаются только MP4, WebM и MOV.');
 if (file.size > 50 * 1024 * 1024) throw new Error('Видео должно быть не больше 50 МБ на бесплатном тарифе Supabase.');
 const extension = file.type === 'video/webm' ? 'webm' : file.type === 'video/quicktime' ? 'mov' : 'mp4';
 const path = session.user.id + '/' + studio.id + '/' + crypto.randomUUID() + '.' + extension;
 await new Promise<void>((resolve, reject) => {
  const xhr = new XMLHttpRequest();
  xhr.open('POST', SUPABASE_URL + '/storage/v1/object/studio-videos/' + path.split('/').map(encodeURIComponent).join('/'));
  xhr.setRequestHeader('apikey', SUPABASE_KEY!);
  xhr.setRequestHeader('Authorization', 'Bearer ' + session.access_token);
  xhr.setRequestHeader('Content-Type', file.type);
  xhr.setRequestHeader('x-upsert', 'false');
  xhr.upload.onprogress = event => { if (event.lengthComputable) onProgress(Math.round(event.loaded / event.total * 100)); };
  xhr.onload = () => {
   if (xhr.status >= 200 && xhr.status < 300) resolve();
   else {
    let message = 'Не удалось загрузить видео.';
    try { const data = JSON.parse(xhr.responseText); message = data.message || data.error || message; } catch {}
    reject(new Error(message));
   }
  };
  xhr.onerror = () => reject(new Error('Ошибка сети при загрузке видео.'));
  xhr.onabort = () => reject(new Error('Загрузка видео отменена.'));
  xhr.send(file);
 });
 return { path, url: getStudioVideoUrl(path) };
}
export async function deleteStudioVideo(session: AuthSession, path: string): Promise<void> {
 ensureConfig();
 const response = await fetch(SUPABASE_URL + '/storage/v1/object/studio-videos/' + path.split('/').map(encodeURIComponent).join('/'), {
  method: 'DELETE',
  headers: { apikey: SUPABASE_KEY!, Authorization: 'Bearer ' + session.access_token },
 });
 if (!response.ok) { const result = await response.json().catch(() => null); throw new Error(result?.message || result?.error || 'Не удалось удалить загруженное видео.'); }
}
export async function getLibrary(session: AuthSession): Promise<string[]> {
 const rows = await api<{ item_id: string }[]>('/rest/v1/library_items?select=item_id&user_id=eq.' + encodeURIComponent(session.user.id), { token: session.access_token });
 return rows.map(row => row.item_id);
}
export async function addLibraryItem(session: AuthSession, itemId: string): Promise<void> {
 await api('/rest/v1/library_items', { method: 'POST', token: session.access_token, prefer: 'resolution=ignore-duplicates,return=minimal', body: { user_id: session.user.id, item_id: itemId } });
}
export async function removeLibraryItem(session: AuthSession, itemId: string): Promise<void> {
 await api('/rest/v1/library_items?user_id=eq.' + encodeURIComponent(session.user.id) + '&item_id=eq.' + encodeURIComponent(itemId), { method: 'DELETE', token: session.access_token });
}


export type CatalogRecord = {
 id: string;
 title: string;
 description: string;
 content_type: string;
 genres: string[];
 release_year: number;
 duration: string;
 rating: number | string;
 creator_name: string;
 poster_url: string;
 backdrop_url: string;
 badge: string | null;
 is_featured: boolean;
 video_url?: string | null;
};

export async function getCatalog(): Promise<CatalogRecord[]> {
 return api<CatalogRecord[]>('/rest/v1/catalog_items?select=id,title,description,content_type,genres,release_year,duration,rating,creator_name,poster_url,backdrop_url,badge,is_featured,video_url&is_published=eq.true&order=sort_order.asc,created_at.desc&limit=100');
}


export type WatchProgressRecord = { item_id: string; position_seconds: number; duration_seconds: number; completed: boolean; updated_at: string; };

export async function getWatchProgress(session: AuthSession): Promise<WatchProgressRecord[]> {
 return api<WatchProgressRecord[]>('/rest/v1/watch_progress?select=item_id,position_seconds,duration_seconds,completed,updated_at&user_id=eq.' + encodeURIComponent(session.user.id) + '&completed=eq.false&order=updated_at.desc', { token: session.access_token });
}

export async function saveWatchProgress(session: AuthSession, itemId: string, positionSeconds: number, durationSeconds: number, completed = false): Promise<void> {
 await api('/rest/v1/watch_progress?on_conflict=user_id,item_id', { method: 'POST', token: session.access_token, prefer: 'resolution=merge-duplicates,return=minimal', body: { user_id: session.user.id, item_id: itemId, position_seconds: Math.max(0, Math.floor(positionSeconds)), duration_seconds: Math.max(0, Math.floor(durationSeconds)), completed, updated_at: new Date().toISOString() } });
}


export type StudioRecord = { id: string; owner_id: string; name: string; slug: string; description: string; logo_url: string | null; };
export async function getMyStudio(session: AuthSession): Promise<StudioRecord | null> {
 const rows = await api<StudioRecord[]>('/rest/v1/studios?select=id,owner_id,name,slug,description,logo_url&owner_id=eq.' + encodeURIComponent(session.user.id) + '&limit=1', { token: session.access_token });
 return rows[0] || null;
}
export async function createStudio(session: AuthSession, name: string, slug: string, description: string): Promise<StudioRecord> {
 const rows = await api<StudioRecord[]>('/rest/v1/studios?select=id,owner_id,name,slug,description,logo_url', { method: 'POST', token: session.access_token, prefer: 'return=representation', body: { owner_id: session.user.id, name, slug, description } });
 if (!rows[0]) throw new Error('Не удалось создать студию.');
 return rows[0];
}
export type NewStudioProject = { title: string; description: string; content_type: string; genres: string[]; release_year: number; duration: string; poster_url: string; backdrop_url: string; video_url: string; };
export async function publishStudioProject(session: AuthSession, studio: StudioRecord, project: NewStudioProject): Promise<void> {
 await api('/rest/v1/catalog_items', { method: 'POST', token: session.access_token, prefer: 'return=minimal', body: { ...project, id: crypto.randomUUID(), creator_name: studio.name, rating: 0, badge: null, is_featured: false, is_published: true, sort_order: 1000, studio_id: studio.id, created_by: session.user.id } });
}


export async function getStudioProjects(session: AuthSession): Promise<CatalogRecord[]> {
 return api<CatalogRecord[]>('/rest/v1/catalog_items?select=id,title,description,content_type,genres,release_year,duration,rating,creator_name,poster_url,backdrop_url,badge,is_featured,video_url&created_by=eq.' + encodeURIComponent(session.user.id) + '&order=created_at.desc&limit=100', { token: session.access_token });
}
export async function deleteStudioProject(session: AuthSession, projectId: string): Promise<void> {
 await api('/rest/v1/catalog_items?id=eq.' + encodeURIComponent(projectId) + '&created_by=eq.' + encodeURIComponent(session.user.id), { method: 'DELETE', token: session.access_token, prefer: 'return=minimal' });
}
