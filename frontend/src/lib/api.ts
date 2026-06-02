// Typed API client for AuthBlock. All network calls go through apiFetch so
// error handling is consistent (throws Error with backend message on non-2xx).

export type Attempt = {
  status: 'ok' | 'error';
  stage: string;
  detail: string;
  at: string;
  projectId: string;
};

export type Project = {
  id: string;
  name: string;
  secret?: string;
  allowedOrigins?: string[];
  allowedChainIds?: number[];
};

type ChallengeResponse = {
  message: string;
  nonce: string;
  expiresAt?: string;
};

type VerifyResponse = {
  token: string;
};

async function apiFetch<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, options);
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`);
  return data as T;
}

export const authApi = {
  challenge: (projectId: string, body: { address: string; chainId: number | null }) =>
    apiFetch<ChallengeResponse>(
      `/v1/projects/${encodeURIComponent(projectId)}/auth/challenge`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }
    ),

  verify: (
    projectId: string,
    body: { address: string; chainId: number | null; nonce: string; signature: string }
  ) =>
    apiFetch<VerifyResponse>(
      `/v1/projects/${encodeURIComponent(projectId)}/auth/verify`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }
    ),

  me: (projectId: string, token: string) =>
    apiFetch<Record<string, unknown>>(
      `/v1/projects/${encodeURIComponent(projectId)}/me`,
      { headers: { Authorization: `Bearer ${token}` } }
    ),

  logout: (projectId: string, token: string) =>
    fetch(`/v1/projects/${encodeURIComponent(projectId)}/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    }).catch(() => null),
};

export const adminApi = {
  getProjects: (adminKey: string) =>
    apiFetch<{ projects: Project[] }>('/api/admin/projects', {
      headers: { 'Content-Type': 'application/json', 'x-admin-key': adminKey },
    }),

  getAttempts: (projectId: string, adminKey: string) =>
    apiFetch<{ attempts: Attempt[] }>(
      `/api/admin/projects/${encodeURIComponent(projectId)}/attempts`,
      { headers: { 'Content-Type': 'application/json', 'x-admin-key': adminKey } }
    ),

  rotateSecret: (projectId: string, adminKey: string) =>
    apiFetch<{ project: Project }>(
      `/api/admin/projects/${encodeURIComponent(projectId)}/rotate-secret`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-admin-key': adminKey },
      }
    ),

  createProject: (
    adminKey: string,
    body: { name: string; projectId: string; allowedOrigins: string[]; allowedChainIds: number[] }
  ) =>
    apiFetch<{ project: Project }>('/api/admin/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-admin-key': adminKey },
      body: JSON.stringify(body),
    }),
};
