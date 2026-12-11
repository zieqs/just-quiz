import type { PublicUser } from "~~/shared/auth";

export const useAuth = () => {
  const user = useState<PublicUser | null>("auth-user", () => null);
  const loading = useState<boolean>("auth-loading", () => false);

  const isAuthenticated = computed(() => user.value !== null);

  /** Load the current session user once (or refresh it). */
  const fetchMe = async (): Promise<void> => {
    try {
      const data = await $fetch<{ user: PublicUser | null }>("/api/auth/me");
      user.value = data.user;
    } catch {
      user.value = null;
    }
  };

  const login = async (email: string, password: string): Promise<PublicUser> => {
    loading.value = true;
    try {
      const data = await $fetch<{ user: PublicUser }>("/api/auth/login", {
        method: "POST",
        body: { email, password },
      });
      user.value = data.user;
      return data.user;
    } finally {
      loading.value = false;
    }
  };

  /** Creates an account. The server also starts a session, so the user is logged in. */
  const register = async (username: string, email: string, password: string): Promise<PublicUser> => {
    loading.value = true;
    try {
      const data = await $fetch<{ user: PublicUser }>("/api/auth/register", {
        method: "POST",
        body: { username, email, password },
      });
      user.value = data.user;
      return data.user;
    } finally {
      loading.value = false;
    }
  };

  const logout = async (): Promise<void> => {
    try {
      await $fetch("/api/auth/logout", { method: "POST" });
    } finally {
      user.value = null;
    }
  };

  return { user, loading, isAuthenticated, fetchMe, login, register, logout };
};
