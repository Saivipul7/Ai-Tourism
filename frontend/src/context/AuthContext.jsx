import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { fetchCurrentUser, loginUser, registerUser, updateCurrentUser } from "../api/auth";
import { ensureCsrfToken } from "../api/client";
import {
  clearAuthStorage,
  getAccessToken,
  getStoredUser,
  setStoredUser,
  setTokens,
} from "../utils/storage";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getStoredUser());
  const [loading, setLoading] = useState(() => Boolean(getAccessToken()));

  useEffect(() => {
    ensureCsrfToken().catch(() => {});
    const token = getAccessToken();
    if (!token) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    fetchCurrentUser()
      .then((profile) => {
        if (!cancelled) {
          setUser(profile);
          setStoredUser(profile);
        }
      })
      .catch(() => {
        if (!cancelled) {
          clearAuthStorage();
          setUser(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (credentials) => {
    clearAuthStorage();
    const data = await loginUser(credentials);
    setTokens({ access: data.access, refresh: data.refresh });
    setStoredUser(data.user);
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(async (payload) => {
    clearAuthStorage();
    const data = await registerUser(payload);
    setTokens({ access: data.access, refresh: data.refresh });
    setStoredUser(data.user);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(() => {
    clearAuthStorage();
    setUser(null);
  }, []);

  const updateProfile = useCallback(async (payload) => {
    const updated = await updateCurrentUser(payload);
    setStoredUser(updated);
    setUser(updated);
    return updated;
  }, []);

  const role = useMemo(() => {
    if (!user) return "guest";
    if (user.is_superuser || user.is_staff || user.role === "admin") return "admin";
    if (user.role === "business_owner") return "business_owner";
    return "tourist";
  }, [user]);

  const value = useMemo(
    () => ({
      user,
      role,
      loading,
      isAuthenticated: Boolean(user),
      login,
      register,
      logout,
      updateProfile,
    }),
    [user, role, loading, login, register, logout, updateProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
