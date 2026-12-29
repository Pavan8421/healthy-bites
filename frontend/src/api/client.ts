const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/+$/, "");

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function readDetail(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { detail?: unknown };
    if (typeof data.detail === "string") {
      return data.detail;
    }
    if (Array.isArray(data.detail)) {
      const messages = data.detail
        .map((item) => {
          if (item && typeof item === "object" && "msg" in item) {
            return String((item as { msg: unknown }).msg).replace(/^Value error, /, "");
          }
          return "";
        })
        .filter(Boolean);
      if (messages.length) {
        return messages[0];
      }
    }
  } catch {
    // Fall through to the generic message.
  }
  return "Request failed";
}

type RequestOptions = {
  method?: string;
  body?: unknown;
  token?: string | null;
};

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  if (!response.ok) {
    throw new ApiError(await readDetail(response), response.status);
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

export async function apiGet<T>(path: string): Promise<T> {
  return request<T>(path);
}

export async function apiPost<T>(path: string, body: unknown): Promise<T> {
  return request<T>(path, { method: "POST", body });
}

export async function apiAdminGet<T>(path: string, token: string): Promise<T> {
  return request<T>(path, { token });
}

export async function apiAdminPost<T>(
  path: string,
  token: string,
  body: unknown = {},
): Promise<T> {
  return request<T>(path, { method: "POST", body, token });
}

export async function apiAdminPatch<T>(
  path: string,
  token: string,
  body: unknown,
): Promise<T> {
  return request<T>(path, { method: "PATCH", body, token });
}

export async function apiAdminDelete(path: string, token: string): Promise<void> {
  await request<void>(path, { method: "DELETE", token });
}

export function resolvePhotoUrl(photoUrl: string | null): string {
  if (!photoUrl) {
    return "";
  }

  try {
    const parsed = new URL(photoUrl, window.location.origin);
    if (parsed.pathname.startsWith("/seed-photos/")) {
      return `${API_BASE}${parsed.pathname}`;
    }
  } catch {
    return photoUrl;
  }

  return photoUrl;
}
