import { createContext } from "react";
import type { AdminUser } from "../api/admin";

export type AdminAuthContextValue = {
  admin: AdminUser | null;
  ready: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
};

export const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);
