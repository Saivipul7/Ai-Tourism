import axios from "axios";
import {
  clearAuthStorage,
  getAccessToken,
  getRefreshToken,
  setTokens,
} from "../utils/storage";

const DEFAULT_API_HOST =
  typeof window !== "undefined" && window.location?.hostname
    ? window.location.hostname
    : "127.0.0.1";

const BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  import.meta.env.VITE_API_URL ||
  `http://${DEFAULT_API_HOST}:8000/api`;

const UNSAFE_METHODS = new Set(["post", "put", "patch", "delete"]);

function getCookie(name) {
  if (typeof document === "undefined" || !document.cookie) return null;
  const prefix = `${name}=`;
  const parts = document.cookie.split(";");
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      return decodeURIComponent(trimmed.slice(prefix.length));
    }
  }
  return null;
}

let csrfTokenCache = null;
let csrfPromise = null;

export async function ensureCsrfToken(forceRefresh = false) {
  if (!forceRefresh) {
    const cookieToken = getCookie("csrftoken");
    if (cookieToken) {
      csrfTokenCache = cookieToken;
      return cookieToken;
    }
    if (csrfTokenCache) {
      return csrfTokenCache;
    }
  }

  if (!csrfPromise || forceRefresh) {
    csrfPromise = axios
      .get(`${BASE_URL}/auth/csrf/`, {
        withCredentials: true,
        timeout: 10000,
      })
      .then(({ data }) => {
        const token = data?.csrfToken || getCookie("csrftoken") || null;
        csrfTokenCache = token;
        return token;
      })
      .catch(() => getCookie("csrftoken") || null)
      .finally(() => {
        csrfPromise = null;
      });
  }

  return csrfPromise;
}

const client = axios.create({
  baseURL: BASE_URL,
  withCredentials: true,
  xsrfCookieName: "csrftoken",
  xsrfHeaderName: "X-CSRFToken",
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 35000,
});

function isPublicAuthUrl(url = "") {
  return (
    url.includes("/auth/login/") ||
    url.includes("/auth/register/") ||
    url.includes("/auth/refresh/") ||
    url.includes("/auth/csrf/")
  );
}

client.interceptors.request.use(async (config) => {
  config.withCredentials = true;
  const token = getAccessToken();
  if (token && !isPublicAuthUrl(config?.url || "")) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  const method = (config.method || "get").toLowerCase();
  if (UNSAFE_METHODS.has(method)) {
    const csrfToken = await ensureCsrfToken();
    if (csrfToken) {
      config.headers["X-CSRFToken"] = csrfToken;
    }
  }
  return config;
});

let isRefreshing = false;
let failedQueue = [];

function processQueue(error, newToken = null) {
  failedQueue.forEach(({ resolve, reject }) => {
    if (error) {
      reject(error);
    } else {
      resolve(newToken);
    }
  });
  failedQueue = [];
}

function isCsrfFailure(error) {
  const status = error.response?.status;
  if (status !== 403) return false;
  const data = error.response?.data || {};
  const msg = String(data.message || data.detail || "").toLowerCase();
  return data.code === "csrf_failed" || msg.includes("csrf");
}

client.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;
    const url = originalRequest?.url || "";

    if (originalRequest && isCsrfFailure(error) && !originalRequest._csrfRetry) {
      originalRequest._csrfRetry = true;
      csrfTokenCache = null;
      const freshToken = await ensureCsrfToken(true);
      if (freshToken) {
        originalRequest.headers["X-CSRFToken"] = freshToken;
        return client(originalRequest);
      }
    }

    const isAuthEndpoint = isPublicAuthUrl(url);

    if (status === 401 && !originalRequest._retry && !isAuthEndpoint) {
      const refresh = getRefreshToken();
      if (!refresh) {
        clearAuthStorage();
        if (window.location.pathname !== "/login") {
          window.location.assign("/login");
        }
        return Promise.reject(error);
      }

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then((token) => {
          originalRequest.headers.Authorization = `Bearer ${token}`;
          return client(originalRequest);
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const csrfToken = await ensureCsrfToken();
        const { data } = await axios.post(
          `${BASE_URL}/auth/refresh/`,
          { refresh },
          {
            withCredentials: true,
            headers: csrfToken ? { "X-CSRFToken": csrfToken } : {},
          }
        );
        setTokens({ access: data.access });
        processQueue(null, data.access);
        originalRequest.headers.Authorization = `Bearer ${data.access}`;
        return client(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        clearAuthStorage();
        if (window.location.pathname !== "/login") {
          window.location.assign("/login");
        }
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

export default client;
