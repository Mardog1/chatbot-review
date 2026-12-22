"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "./api";

interface Me {
  id: string;
  displayName: string;
}
interface Session {
  accessToken: string;
}
interface AuthState {
  me: Me | null;
  token: string | null;
  loading: boolean;
  setSession: (s: Session) => Promise<void>;
  logout: () => Promise<void>;
}

const Ctx = createContext<AuthState | null>(null);

// Access token зөвхөн санах ойд байна (localStorage-д хадгалахгүй). Refresh token нь httpOnly cookie.
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);

  const setSession = useCallback(async (s: Session) => {
    setToken(s.accessToken);
    setMe(await api<Me>("/users/me", { token: s.accessToken }));
  }, []);

  useEffect(() => {
    api<Session>("/auth/refresh", { method: "POST" })
      .then(setSession)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [setSession]);

  // Access token дуусахаас өмнө шинэчилнэ.
  useEffect(() => {
    if (!token) return;
    const t = setTimeout(
      () => {
        api<Session>("/auth/refresh", { method: "POST" })
          .then(setSession)
          .catch(() => {
            setToken(null);
            setMe(null);
          });
      },
      12 * 60 * 1000,
    );
    return () => clearTimeout(t);
  }, [token, setSession]);

  const logout = useCallback(async () => {
    await api("/auth/logout", { method: "POST" }).catch(() => {});
    // Chat-ын түүх зөвхөн энэ browser-т (localStorage, 24 цаг); гарахад устгана.
    try {
      for (const st of [sessionStorage, localStorage])
        for (const k of Object.keys(st)) if (k.startsWith("chat:") || k === "loc") st.removeItem(k);
    } catch {}
    setToken(null);
    setMe(null);
  }, []);

  return <Ctx.Provider value={{ me, token, loading, setSession, logout }}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthState {
  const v = useContext(Ctx);
  if (!v) throw new Error("AuthProvider алга");
  return v;
}
