import axios from "axios";

export const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8000/api";

/* NOTE: localStorage is simple and fine for development. For stricter production
   security, serve the API and SPA from the same site and move the refresh token
   to an HttpOnly cookie. */
export const tokenStore = {
  get access() { return localStorage.getItem("gym_access"); },
  get refresh() { return localStorage.getItem("gym_refresh"); },
  set({ access, refresh }) {
    if (access) localStorage.setItem("gym_access", access);
    if (refresh) localStorage.setItem("gym_refresh", refresh);
  },
  clear() {
    localStorage.removeItem("gym_access");
    localStorage.removeItem("gym_refresh");
  },
};

const api = axios.create({ baseURL: BASE_URL, headers: { "Content-Type": "application/json" } });

api.interceptors.request.use((config) => {
  const token = tokenStore.access;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// One shared refresh call, so parallel 401s don't trigger multiple refreshes
let refreshPromise = null;
async function refreshAccessToken() {
  const refresh = tokenStore.refresh;
  if (!refresh) throw new Error("No refresh token");
  const { data } = await axios.post(`${BASE_URL}/auth/token/refresh/`, { refresh });
  tokenStore.set({ access: data.access, refresh: data.refresh || refresh }); // refresh rotates
  return data.access;
}

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    const url = original?.url || "";
    const isAuthCall = url.includes("/auth/login/") || url.includes("/auth/token/refresh/");

    if (error.response?.status === 401 && original && !original._retry && !isAuthCall && tokenStore.refresh) {
      original._retry = true;
      try {
        refreshPromise = refreshPromise || refreshAccessToken().finally(() => { refreshPromise = null; });
        const newAccess = await refreshPromise;
        original.headers.Authorization = `Bearer ${newAccess}`;
        return api(original);
      } catch (refreshError) {
        tokenStore.clear();
        window.dispatchEvent(new Event("auth:logout"));
        return Promise.reject(refreshError);
      }
    }
    return Promise.reject(error);
  }
);

/** Turn a DRF error response into one readable string. */
export function getErrorMessage(error, fallback = "Something went wrong. Please try again.") {
  const data = error?.response?.data;
  if (!data) return error?.message === "Network Error" ? "Cannot reach the server." : fallback;
  if (typeof data === "string") return data.length < 200 ? data : fallback;
  if (data.detail) return String(data.detail);
  const parts = Object.entries(data).map(([field, msgs]) => {
    const text = Array.isArray(msgs) ? msgs.join(" ") : typeof msgs === "object" ? JSON.stringify(msgs) : String(msgs);
    return field === "non_field_errors" ? text : `${field}: ${text}`;
  });
  return parts.join(" • ") || fallback;
}

export const asList = (data) => (Array.isArray(data) ? data : data?.results ?? []);

export default api;
