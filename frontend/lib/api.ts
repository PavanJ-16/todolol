const BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
const AUTH_STORAGE_KEY = "taskflow-user";

export type TaskStatus = "todo" | "in-progress" | "done";
export type UserRole = "manager" | "employee";

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  avatar_color: string;
  created_at: string;
}

export interface AuthResponse {
  user: User;
}

export interface Comment {
  id: number;
  content: string;
  task_id: number;
  author_id: number | null;
  author: User | null;
  created_at: string;
}

export interface Task {
  id: number;
  title: string;
  description: string | null;
  status: TaskStatus;
  due_date: string | null;
  creator_id: number | null;
  assignee_id: number | null;
  creator: User | null;
  assignee: User | null;
  comments: Comment[];
  created_at: string;
  updated_at: string;
}

async function req<T>(path: string, options?: RequestInit): Promise<T> {
  const storedUser = getStoredUser();
  const authHeaders = storedUser ? { "x-user-id": String(storedUser.id) } : {};
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { "Content-Type": "application/json", ...authHeaders, ...(options?.headers || {}) },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Request failed: ${res.status}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export function getStoredUser(): User | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as User;
  } catch {
    return null;
  }
}

export function setStoredUser(user: User) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(user));
}

export function clearStoredUser() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(AUTH_STORAGE_KEY);
}

export const signup = (data: { name: string; email: string; password: string; role: UserRole; avatar_color?: string }) =>
  req<AuthResponse>("/auth/signup", { method: "POST", body: JSON.stringify(data) });

export const login = (data: { email: string; password: string }) =>
  req<AuthResponse>("/auth/login", { method: "POST", body: JSON.stringify(data) });

export const getMe = () => req<AuthResponse>("/auth/me");

// ─── Users ────────────────────────────────────────────────────────────────────
export const getUsers = () => req<User[]>("/users");
export const createUser = (data: { name: string; email: string; password: string; role: UserRole; avatar_color?: string }) =>
  req<User>("/users", { method: "POST", body: JSON.stringify(data) });
export const deleteUser = (id: number) => req<void>(`/users/${id}`, { method: "DELETE" });

// ─── Tasks ────────────────────────────────────────────────────────────────────
export const getTasks = (params?: { status?: TaskStatus; assignee_id?: number }) => {
  const qs = new URLSearchParams();
  if (params?.status) qs.set("status", params.status);
  if (params?.assignee_id !== undefined) qs.set("assignee_id", String(params.assignee_id));
  return req<Task[]>(`/tasks${qs.toString() ? "?" + qs.toString() : ""}`);
};

export const createTask = (data: {
  title: string;
  description?: string;
  due_date?: string;
  assignee_id?: number;
  creator_id?: number;
}) => req<Task>("/tasks", { method: "POST", body: JSON.stringify(data) });

export const updateTask = (id: number, data: Partial<{ title: string; description: string; status: TaskStatus; due_date: string; assignee_id: number | null }>) =>
  req<Task>(`/tasks/${id}`, { method: "PATCH", body: JSON.stringify(data) });

export const deleteTask = (id: number) => req<void>(`/tasks/${id}`, { method: "DELETE" });

// ─── Comments ─────────────────────────────────────────────────────────────────
export const createComment = (taskId: number, data: { content: string; author_id?: number }) =>
  req<Comment>(`/tasks/${taskId}/comments`, { method: "POST", body: JSON.stringify(data) });

export const deleteComment = (taskId: number, commentId: number) =>
  req<void>(`/tasks/${taskId}/comments/${commentId}`, { method: "DELETE" });
