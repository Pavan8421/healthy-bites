import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { getAdminMe, loginAdmin, logoutAdmin, type AdminUser } from "../api/admin";
import { AdminAuthContext, type AdminAuthContextValue } from "./context";
import { readAdminToken, writeAdminToken } from "./storage";

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [ready, setReady] = useState(() => readAdminToken() === null);

  useEffect(() => {
    let cancelled = false;

    if (!readAdminToken()) {
      return;
    }

    getAdminMe()
      .then((user) => {
        if (!cancelled) {
          setAdmin(user);
        }
      })
      .catch(() => {
        writeAdminToken(null);
        if (!cancelled) {
          setAdmin(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setReady(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const result = await loginAdmin(email, password);
    writeAdminToken(result.access_token);
    setAdmin(result.admin);
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutAdmin();
    } catch {
      // Clear the local session even if the logout call fails.
    }
    writeAdminToken(null);
    setAdmin(null);
  }, []);

  const value = useMemo<AdminAuthContextValue>(
    () => ({
      admin,
      ready,
      login,
      logout,
    }),
    [admin, ready, login, logout],
  );

  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>;
}
