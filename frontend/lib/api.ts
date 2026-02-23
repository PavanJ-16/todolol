const BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export type TaskStatus = "todo" | "in-progress" | "done";

export interface User {
  id: number;
  name: string;
  email: string;
  avatar_color: string;
  created_at: string;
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
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Request failed: ${res.status}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

// ─── Users ────────────────────────────────────────────────────────────────────
export const getUsers = () => req<User[]>("/users");
export const createUser = (data: { name: string; email: string; avatar_color?: string }) =>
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
