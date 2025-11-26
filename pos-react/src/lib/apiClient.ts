const API_BASE_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8001/api";

const TOKEN_KEY = "auth_token";
const USER_KEY = "auth_user";

const getToken = () => localStorage.getItem(TOKEN_KEY);

const setToken = (token: string) => {
  localStorage.setItem(TOKEN_KEY, token);
};

const setUser = (user: unknown) => {
  localStorage.setItem(USER_KEY, JSON.stringify(user));
};

const getUser = <T = unknown>() => {
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;

  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
};

const clearSession = () => {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
};

type RequestOptions = RequestInit & {
  skipAuth?: boolean;
};

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const token = getToken();
  const headers: HeadersInit = {
    Accept: "application/json",
    ...(options.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
    ...options.headers,
  };

  if (!options.skipAuth && token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
    body: options.body instanceof FormData ? options.body : options.body ? JSON.stringify(options.body) : undefined,
  });

  let data: any = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    if (response.status === 401) {
      clearSession();
    }

    const message = data?.message ?? "Something went wrong. Please try again.";
    throw new Error(message);
  }

  return data as T;
}

export const apiClient = {
  get: <T>(path: string, options?: RequestOptions) => request<T>(path, { ...options, method: "GET" }),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) => request<T>(path, { ...options, method: "POST", body }),
  put: <T>(path: string, body?: unknown, options?: RequestOptions) => request<T>(path, { ...options, method: "PUT", body }),
  delete: <T>(path: string, options?: RequestOptions) => request<T>(path, { ...options, method: "DELETE" }),
};

export const authStorage = {
  setSession(token: string, user: unknown) {
    setToken(token);
    setUser(user);
  },
  clearSession() {
    clearSession();
  },
  getUser,
  getToken,
};

