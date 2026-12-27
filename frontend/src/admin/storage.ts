const TOKEN_KEY = "healthy-bites-admin-token";

export function readAdminToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function writeAdminToken(token: string | null) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
    return;
  }
  localStorage.removeItem(TOKEN_KEY);
}
