import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { authApi } from "../api/endpoints";
import { tokenStore } from "../api/client";
import { homePath } from "../config/modules";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [modules, setModules] = useState([]);
  const [permissions, setPermissions] = useState({});
  const [loading, setLoading] = useState(Boolean(tokenStore.access));

  const clearSession = useCallback(() => {
    tokenStore.clear();
    setUser(null); setModules([]); setPermissions({});
  }, []);

  // Only replace state when something really changed (avoids needless re-fetches on tab focus)
  const applyUser = useCallback((me) => {
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    setUser((prev) => (same(prev, me) ? prev : me));
    setModules((prev) => (same(prev, me.modules) ? prev : me.modules || []));
    setPermissions((prev) => (same(prev, me.permissions) ? prev : me.permissions || {}));
  }, []);

  const refreshUser = useCallback(async () => {
    if (!tokenStore.access) return;
    try { applyUser(await authApi.me()); } catch { /* the Axios client handles expired sessions */ }
  }, [applyUser]);

  useEffect(() => {
    if (!tokenStore.access) return;
    authApi.me().then(applyUser).catch(clearSession).finally(() => setLoading(false));
  }, [applyUser, clearSession]);

  // Axios fires this when the refresh token is rejected
  useEffect(() => {
    window.addEventListener("auth:logout", clearSession);
    return () => window.removeEventListener("auth:logout", clearSession);
  }, [clearSession]);

  // Pick up the Admin's permission-toggle changes when the user returns to the tab
  useEffect(() => {
    const onVisible = () => document.visibilityState === "visible" && refreshUser();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", refreshUser);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", refreshUser);
    };
  }, [refreshUser]);

  const login = useCallback(async (email, password) => {
    const data = await authApi.login(email, password);
    tokenStore.set({ access: data.access, refresh: data.refresh });
    const me = await authApi.me(); // /me/ is the source of truth for role, modules & permissions
    applyUser(me);
    return me;
  }, [applyUser]);

  const logout = useCallback(async () => {
    try { if (tokenStore.refresh) await authApi.logout(tokenStore.refresh); } catch { /* ignore */ }
    clearSession();
  }, [clearSession]);

  const can = useCallback((key) => user?.role === "ADMIN" || Boolean(permissions[key]), [user, permissions]);
  const hasModule = useCallback((key) => modules.includes(key), [modules]);

  const value = useMemo(() => ({
    user,
    role: user?.role ?? null,
    modules,
    permissions,
    loading,
    isAuthenticated: Boolean(user),
    home: user ? homePath(user.role) : "/login",
    hasModule,
    /** Feature toggle check. Admin can do everything. */
    can,
    login, logout, refreshUser,
  }), [user, modules, permissions, loading, login, logout, refreshUser, can, hasModule]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
