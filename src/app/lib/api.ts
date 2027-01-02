const BASE = '/api';

function getToken() {
  return localStorage.getItem('editor_token') || '';
}

function authHeaders() {
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` };
}

// Auth
export async function login(passcode: string) {
  const res = await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ passcode }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Login failed');
  localStorage.setItem('editor_token', data.token);
  return data;
}

export async function verifyToken() {
  const res = await fetch(`${BASE}/auth/verify`, { headers: authHeaders() });
  return res.ok;
}

export function logout() {
  localStorage.removeItem('editor_token');
}

// Site settings
export interface HomeIntro {
  visible: boolean;
  name: string;
  title: string;
  title_es: string;
  role: string;
  role_es: string;
  tagline: string;
  tagline_es: string;
  about_text: string;
  about_text_es: string;
  resume_label: string;
  resume_label_es: string;
  /** Background of the resume square, as #rrggbb. */
  resume_color: string;
}

export interface SiteSettings {
  favicon_url: string;
  case_studies_visible: boolean;
  agent_visible: boolean;
  projects_grid_columns: number;
  case_studies_grid_columns: number;
  home_intro: HomeIntro;
}

export async function getSiteSettings(): Promise<SiteSettings> {
  const res = await fetch(`${BASE}/settings`);
  if (!res.ok) throw new Error('Settings fetch failed');
  return res.json();
}

export async function updateSiteSettings(settings: SiteSettings) {
  const res = await fetch(`${BASE}/settings`, {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify(settings),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Site settings update failed');
  return data as SiteSettings;
}

export async function updateFavicon(favicon_url: string) {
  const res = await fetch(`${BASE}/settings/favicon`, {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify({ favicon_url }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Favicon update failed');
  return data as { favicon_url: string };
}

export async function updatePageVisibility(
  case_studies_visible: boolean,
  agent_visible: boolean,
) {
  const res = await fetch(`${BASE}/settings/visibility`, {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify({ case_studies_visible, agent_visible }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Visibility update failed');
  return data as Pick<SiteSettings, 'case_studies_visible' | 'agent_visible'>;
}

// Projects (public)
const preloaded = new Map<string, { at: number; request: Promise<unknown> }>();

/** Asks for a list that the next page is about to need, so that it is there when the page appears. */
export function preloadProjects(type: string) {
  preloaded.delete(type);
  const request = getProjects(type).catch(() => null);
  preloaded.set(type, { at: Date.now(), request });
}

export async function getProjects(type?: string) {
  const early = type ? preloaded.get(type) : undefined;
  if (type && early) {
    preloaded.delete(type);
    const data = Date.now() - early.at < 5000 ? await early.request : null;
    if (data) return data;
  }
  const url = type ? `${BASE}/projects?type=${type}` : `${BASE}/projects`;
  const res = await fetch(url);
  return res.json();
}

export async function getProject(id: string) {
  const res = await fetch(`${BASE}/projects/${id}`);
  if (!res.ok) return null;
  return res.json();
}

export async function getReviewProject(token: string) {
  const res = await fetch(`${BASE}/projects/review/${encodeURIComponent(token)}`, {
    cache: 'no-store',
  });
  if (!res.ok) return null;
  return res.json();
}

// Projects (editor)
export async function getEditorProjects(type?: string): Promise<unknown[]> {
  const url = type ? `${BASE}/projects/editor/all?type=${type}` : `${BASE}/projects/editor/all`;
  const res = await fetch(url, { headers: authHeaders() });
  if (!res.ok) throw new Error(`Editor fetch failed: ${res.status}`);
  const data = await res.json();
  return Array.isArray(data) ? data : [];
}

export async function createProject(type: string, name: string) {
  const res = await fetch(`${BASE}/projects/editor`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ type, name }),
  });
  if (!res.ok) throw new Error('Create failed');
  return res.json();
}

export async function updateProject(id: string, fields: Record<string, unknown>) {
  const res = await fetch(`${BASE}/projects/editor/${id}`, {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify(fields),
  });
  if (!res.ok) throw new Error('Update failed');
  return res.json();
}

export async function createProjectReviewLink(id: string): Promise<{ token: string; path: string }> {
  const res = await fetch(`${BASE}/projects/editor/${encodeURIComponent(id)}/review-link`, {
    method: 'POST',
    headers: authHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Could not create review link');
  return data;
}

export async function deleteProject(id: string) {
  await fetch(`${BASE}/projects/editor/${id}`, { method: 'DELETE', headers: authHeaders() });
}

export async function reorderProjects(ids: string[]) {
  await fetch(`${BASE}/projects/editor/reorder`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ ids }),
  });
}

// About
export async function getAbout() {
  const res = await fetch(`${BASE}/about`);
  return res.json();
}

export async function updateAbout(content_html: string) {
  const res = await fetch(`${BASE}/about`, {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify({ content_html }),
  });
  if (!res.ok) throw new Error('Update failed');
  return res.json();
}

// Resume
export async function updateResume(resume_content: string) {
  const res = await fetch(`${BASE}/about/resume`, {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify({ resume_content }),
  });
  if (!res.ok) throw new Error('Update failed');
  return res.json();
}

// Images (editor)
export async function uploadImage(file: File): Promise<{ id: string; url: string }> {
  let dimensions: { width: number; height: number } | null = null;
  try {
    if (typeof createImageBitmap === 'function') {
      const bitmap = await createImageBitmap(file);
      dimensions = { width: bitmap.width, height: bitmap.height };
      bitmap.close();
    }
  } catch {
    // Fall back to the browser's image decoder below.
  }
  if (!dimensions) {
    try {
      const objectUrl = URL.createObjectURL(file);
      dimensions = await new Promise(resolve => {
        const image = new Image();
        image.onload = () => {
          URL.revokeObjectURL(objectUrl);
          resolve(image.naturalWidth > 0 && image.naturalHeight > 0
            ? { width: image.naturalWidth, height: image.naturalHeight }
            : null);
        };
        image.onerror = () => {
          URL.revokeObjectURL(objectUrl);
          resolve(null);
        };
        image.src = objectUrl;
      });
    } catch {
      // Keep uploads working even if the browser cannot decode dimensions.
    }
  }

  const form = new FormData();
  form.append('file', file);
  const res = await fetch(`${BASE}/images/editor/upload`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${getToken()}` },
    body: form,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Upload failed');
  if (dimensions && dimensions.width > 0 && dimensions.height > 0) {
    // Store intrinsic dimensions in the URL fragment: browsers do not send it
    // to the server, but the content renderer can use it before loading.
    data.url = `${data.url}#portfolio-image=${dimensions.width}x${dimensions.height}`;
  }
  return data;
}
