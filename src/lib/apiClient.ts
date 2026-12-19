import { auth } from './firebase';

let inMemoryAdminToken: string | null = null;

export function setAdminBearerToken(token: string | null) {
  inMemoryAdminToken = token;
}

export async function getAdminBearerToken(): Promise<string | null> {
  if (inMemoryAdminToken) {
    return inMemoryAdminToken;
  }
  const user = auth.currentUser;
  if (user) {
    try {
      return await user.getIdToken();
    } catch {
      return null;
    }
  }
  return null;
}

export async function apiFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const token = await getAdminBearerToken();
  const headers = new Headers(init.headers);
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  return fetch(input, { ...init, headers });
}
