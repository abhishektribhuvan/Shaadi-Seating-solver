const API_BASE = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_URL ?? '';

export function isCloudConfigured(): boolean {
  return Boolean(API_BASE && API_BASE.trim().length > 0);
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    throw new Error(`API ${res.status}: ${await res.text()}`);
  }
  return (await res.json()) as T;
}

export const apiClient = {
  health: () => request<{ status: string }>('/api/health'),
  listEvents: () => request<{ id: string; name: string; unit: string }[]>('/api/events'),
  createEvent: (name: string) =>
    request<{ id: string; name: string; unit: string }>('/api/events', {
      method: 'POST',
      body: JSON.stringify({ name }),
    }),
  saveProjectSnapshot: (eventId: string, snapshot: unknown) =>
    request<{ saved: boolean }>(`/api/events/${eventId}/venue`, {
      method: 'PUT',
      body: JSON.stringify(snapshot),
    }),
  loadProjectSnapshot: (eventId: string) =>
    request<unknown>(`/api/events/${eventId}/layout`),
  startCloudOptimize: (eventId: string, payload: unknown) =>
    request<{ executionArn?: string; feasible?: boolean }>(`/api/events/${eventId}/optimize`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
