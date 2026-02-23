"use client";

import { useState, useEffect, useCallback } from "react";
import * as api from "@/lib/api";
import type { Task, User, TaskStatus } from "@/lib/api";

// ─── Icons (inline SVG helpers) ────────────────────────────────────────────────
const Icon = {
  logo: () => (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
      <rect width="28" height="28" rx="8" fill="white" fillOpacity=".2" />
      <polyline points="6,14 11,19 22,9" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  tasks: () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="3" /><polyline points="9,12 11,14 15,10" /></svg>,
  users: () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></svg>,
  plus: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>,
  close: () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>,
  calendar: () => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></svg>,
  comment: () => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>,
  trash: () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><polyline points="3,6 5,6 21,6" /><path d="M19,6v14a2,2 0 0,1-2,2H7a2,2 0 0,1-2-2V6m3,0V4a2,2 0 0,1 2-2h4a2,2 0 0,1 2,2v2" /></svg>,
  user: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>,
  edit: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>,
  filter: () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><polygon points="22,3 2,3 10,12.46 10,19 14,21 14,12.46" /></svg>,
};

// ─── Helpers ────────────────────────────────────────────────────────────────────
function initials(name: string) {
  return name.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();
}

function fmtDate(iso: string | null) {
  if (!iso) return null;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function isOverdue(due: string | null) {
  if (!due) return false;
  return new Date(due) < new Date();
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

const STATUS_LABELS: Record<TaskStatus, string> = {
  todo: "To Do",
  "in-progress": "In Progress",
  done: "Done",
};

const COLORS = ["#c0392b","#e74c3c","#8e44ad","#2980b9","#16a085","#d35400","#27ae60","#2c3e50"];

// ─── Avatar ────────────────────────────────────────────────────────────────────
function Avatar({ user, size = "sm" }: { user: User | null; size?: "sm" | "lg" }) {
  if (!user) return (
    <div className={`avatar${size === "lg" ? " avatar-lg" : ""}`} style={{ background: "#9ca3af" }}>?</div>
  );
  return (
    <div className={`avatar${size === "lg" ? " avatar-lg" : ""}`} title={user.name} style={{ background: user.avatar_color }}>
      {initials(user.name)}
    </div>
  );
}

// ─── Task Card ─────────────────────────────────────────────────────────────────
function TaskCard({ task, onClick }: { task: Task; onClick: () => void }) {
  const overdue = isOverdue(task.due_date);
  return (
    <div className="task-card" onClick={onClick} id={`task-card-${task.id}`}>
      <div className="task-card-title">{task.title}</div>
      <div className="task-card-meta">
        {task.due_date && (
          <span className={`task-card-due${overdue && task.status !== "done" ? " overdue" : ""}`}>
            <Icon.calendar /> {fmtDate(task.due_date)}
          </span>
        )}
      </div>
      <div className="task-card-footer">
        <Avatar user={task.assignee} />
        {task.comments.length > 0 && (
          <span className="comment-count">
            <Icon.comment /> {task.comments.length}
          </span>
        )}
      </div>
    </div>
  );
}

// ─── Column ────────────────────────────────────────────────────────────────────
function Column({ status, tasks, onCardClick, onAddClick }: {
  status: TaskStatus;
  tasks: Task[];
  onCardClick: (t: Task) => void;
  onAddClick: (s: TaskStatus) => void;
}) {
  return (
    <div className="column">
      <div className={`column-header ${status}`}>
        <div className="column-title">
          <span className={`status-dot ${status}`} />
          {STATUS_LABELS[status]}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span className="column-count">{tasks.length}</span>
          <button className="btn btn-ghost btn-sm" onClick={() => onAddClick(status)} id={`add-task-${status}`} title="Add task">
            <Icon.plus />
          </button>
        </div>
      </div>
      <div className="column-body">
        {tasks.length === 0 ? (
          <div className="empty-state" style={{ padding: "28px 16px" }}>
            <p>No tasks here</p>
          </div>
        ) : (
          tasks.map(t => <TaskCard key={t.id} task={t} onClick={() => onCardClick(t)} />)
        )}
      </div>
    </div>
  );
}

// ─── Create Task Modal ─────────────────────────────────────────────────────────
function CreateTaskModal({ users, defaultStatus, onClose, onCreated }: {
  users: User[];
  defaultStatus: TaskStatus;
  onClose: () => void;
  onCreated: (t: Task) => void;
}) {
  const [form, setForm] = useState({
    title: "", description: "", due_date: "", assignee_id: "", creator_id: "", status: defaultStatus,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title.trim()) { setError("Title is required."); return; }
    setSaving(true);
    try {
      const payload: Parameters<typeof api.createTask>[0] = { title: form.title.trim() };
      if (form.description) payload.description = form.description;
      if (form.due_date) payload.due_date = new Date(form.due_date).toISOString();
      if (form.assignee_id) payload.assignee_id = Number(form.assignee_id);
      if (form.creator_id) payload.creator_id = Number(form.creator_id);
      const task = await api.createTask(payload);
      if (form.status !== "todo") await api.updateTask(task.id, { status: form.status });
      onCreated({ ...task, status: form.status });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to create task");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">Create New Task</h2>
          <button className="btn btn-ghost" onClick={onClose}><Icon.close /></button>
        </div>
        <form className="modal-body" onSubmit={submit}>
          {error && <div style={{ color: "var(--red-600)", fontSize: ".85rem", marginBottom: 12 }}>{error}</div>}
          <div className="form-group">
            <label className="form-label">Title *</label>
            <input id="task-title-input" className="form-input" placeholder="What needs to be done?" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} autoFocus />
          </div>
          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea className="form-textarea" placeholder="Add more details..." value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
          </div>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Due Date</label>
              <input type="datetime-local" className="form-input" value={form.due_date} onChange={e => setForm(f => ({ ...f, due_date: e.target.value }))} />
            </div>
            <div className="form-group">
              <label className="form-label">Status</label>
              <select className="form-select" value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value as TaskStatus }))}>
                <option value="todo">To Do</option>
                <option value="in-progress">In Progress</option>
                <option value="done">Done</option>
              </select>
            </div>
          </div>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Assignee</label>
              <select className="form-select" value={form.assignee_id} onChange={e => setForm(f => ({ ...f, assignee_id: e.target.value }))}>
                <option value="">Unassigned</option>
                {users.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Created by</label>
              <select className="form-select" value={form.creator_id} onChange={e => setForm(f => ({ ...f, creator_id: e.target.value }))}>
                <option value="">—</option>
                {users.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select>
            </div>
          </div>
          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button id="create-task-submit" type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Creating…" : "Create Task"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Task Detail Modal ─────────────────────────────────────────────────────────
function TaskDetailModal({ task: initial, users, onClose, onUpdated, onDeleted }: {
  task: Task;
  users: User[];
  onClose: () => void;
  onUpdated: (t: Task) => void;
  onDeleted: (id: number) => void;
}) {
  const [task, setTask] = useState(initial);
  const [commentText, setCommentText] = useState("");
  const [commentAuthor, setCommentAuthor] = useState<string>("");
  const [submittingComment, setSubmittingComment] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    title: initial.title,
    description: initial.description ?? "",
    due_date: initial.due_date ? initial.due_date.slice(0, 16) : "",
    assignee_id: String(initial.assignee_id ?? ""),
  });

  async function changeStatus(s: TaskStatus) {
    const updated = await api.updateTask(task.id, { status: s });
    setTask(updated);
    onUpdated(updated);
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    const payload: Parameters<typeof api.updateTask>[1] = { title: editForm.title };
    if (editForm.description) payload.description = editForm.description;
    payload.due_date = editForm.due_date ? new Date(editForm.due_date).toISOString() : undefined;
    payload.assignee_id = editForm.assignee_id ? Number(editForm.assignee_id) : null;
    const updated = await api.updateTask(task.id, payload);
    setTask(updated);
    onUpdated(updated);
    setEditing(false);
  }

  async function submitComment(e: React.FormEvent) {
    e.preventDefault();
    if (!commentText.trim()) return;
    setSubmittingComment(true);
    const payload: { content: string; author_id?: number } = { content: commentText.trim() };
    if (commentAuthor) payload.author_id = Number(commentAuthor);
    const comment = await api.createComment(task.id, payload);
    setTask(t => ({ ...t, comments: [...t.comments, comment] }));
    setCommentText("");
    setSubmittingComment(false);
  }

  async function delComment(commentId: number) {
    await api.deleteComment(task.id, commentId);
    setTask(t => ({ ...t, comments: t.comments.filter(c => c.id !== commentId) }));
  }

  async function deleteTask() {
    if (!confirm("Delete this task?")) return;
    await api.deleteTask(task.id);
    onDeleted(task.id);
    onClose();
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal task-detail-modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          {editing ? (
            <input className="form-input" value={editForm.title} onChange={e => setEditForm(f => ({ ...f, title: e.target.value }))} style={{ fontSize: "1.1rem", fontWeight: 700 }} />
          ) : (
            <h2 className="modal-title" style={{ flex: 1 }}>{task.title}</h2>
          )}
          <div style={{ display: "flex", gap: 6 }}>
            <button className="btn btn-ghost btn-sm" onClick={() => setEditing(e => !e)} id="edit-task-btn" title="Edit"><Icon.edit /></button>
            <button className="btn btn-danger btn-sm" onClick={deleteTask} id="delete-task-btn" title="Delete"><Icon.trash /></button>
            <button className="btn btn-ghost" onClick={onClose}><Icon.close /></button>
          </div>
        </div>
        <div className="modal-body">
          {/* Status row */}
          <div className="task-detail-status-row">
            {(["todo", "in-progress", "done"] as TaskStatus[]).map(s => (
              <button key={s} className={`status-btn ${s}${task.status === s ? " active" : ""}`}
                onClick={() => changeStatus(s)} id={`status-btn-${s}`}>
                <span className={`status-dot ${s}`} />{STATUS_LABELS[s]}
              </button>
            ))}
          </div>

          {/* Info grid */}
          <div className="task-detail-info">
            <div className="task-detail-info-item">
              <label>Assignee</label>
              {editing ? (
                <select className="form-select" value={editForm.assignee_id} onChange={e => setEditForm(f => ({ ...f, assignee_id: e.target.value }))}>
                  <option value="">Unassigned</option>
                  {users.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
                </select>
              ) : (
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}><Avatar user={task.assignee} /> {task.assignee?.name ?? "Unassigned"}</div>
              )}
            </div>
            <div className="task-detail-info-item">
              <label>Created by</label>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}><Avatar user={task.creator} /> {task.creator?.name ?? "—"}</div>
            </div>
            <div className="task-detail-info-item">
              <label>Due Date</label>
              {editing ? (
                <input type="datetime-local" className="form-input" value={editForm.due_date} onChange={e => setEditForm(f => ({ ...f, due_date: e.target.value }))} />
              ) : (
                <div style={{ display: "flex", alignItems: "center", gap: 6, color: isOverdue(task.due_date) && task.status !== "done" ? "var(--red-500)" : undefined }}>
                  <Icon.calendar /> {fmtDate(task.due_date) ?? "No due date"}
                </div>
              )}
            </div>
            <div className="task-detail-info-item">
              <label>Created</label>
              <div style={{ fontSize: ".88rem", fontWeight: 500, color: "var(--gray-700)" }}>{fmtDate(task.created_at)}</div>
            </div>
          </div>

          {/* Description */}
          <div className="form-group">
            <label className="form-label">Description</label>
            {editing ? (
              <textarea className="form-textarea" value={editForm.description} onChange={e => setEditForm(f => ({ ...f, description: e.target.value }))} placeholder="Add a description..." />
            ) : (
              <p className="task-description">{task.description || <span style={{ color: "var(--gray-400)" }}>No description</span>}</p>
            )}
          </div>

          {editing && (
            <div className="form-actions">
              <button className="btn btn-secondary" onClick={() => setEditing(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={saveEdit} id="save-edit-btn">Save Changes</button>
            </div>
          )}

          <div className="divider" style={{ margin: "20px 0" }} />

          {/* Comments */}
          <div className="comments-section">
            <div className="comments-title">
              <Icon.comment /> Comments ({task.comments.length})
            </div>
            {task.comments.map(c => (
              <div key={c.id} className="comment-item">
                <Avatar user={c.author} />
                <div className="comment-body">
                  <span className="comment-author">{c.author?.name ?? "Anonymous"}</span>
                  <span className="comment-time">{timeAgo(c.created_at)}</span>
                  <p className="comment-text">{c.content}</p>
                </div>
                <button className="btn btn-ghost btn-sm" style={{ color: "var(--gray-400)" }} onClick={() => delComment(c.id)} title="Delete comment">
                  <Icon.trash />
                </button>
              </div>
            ))}

            <form onSubmit={submitComment}>
              <div className="comment-input-row">
                <textarea
                  id="comment-input"
                  placeholder="Write a comment…"
                  value={commentText}
                  onChange={e => setCommentText(e.target.value)}
                />
              </div>
              <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 8 }}>
                <select className="form-select" style={{ flex: 1 }} value={commentAuthor} onChange={e => setCommentAuthor(e.target.value)}>
                  <option value="">Post as Anonymous</option>
                  {users.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
                </select>
                <button id="submit-comment-btn" type="submit" className="btn btn-primary btn-sm" disabled={submittingComment || !commentText.trim()}>
                  {submittingComment ? "Posting…" : "Post"}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Create User Modal ─────────────────────────────────────────────────────────
function CreateUserModal({ onClose, onCreated }: { onClose: () => void; onCreated: (u: User) => void }) {
  const [form, setForm] = useState({ name: "", email: "", avatar_color: COLORS[0] });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim()) { setError("Name and email are required."); return; }
    setSaving(true);
    try {
      const user = await api.createUser(form);
      onCreated(user);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">Add Team Member</h2>
          <button className="btn btn-ghost" onClick={onClose}><Icon.close /></button>
        </div>
        <form className="modal-body" onSubmit={submit}>
          {error && <div style={{ color: "var(--red-600)", fontSize: ".85rem", marginBottom: 12 }}>{error}</div>}
          <div className="form-group">
            <label className="form-label">Full Name *</label>
            <input id="user-name-input" className="form-input" placeholder="e.g. Jane Doe" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} autoFocus />
          </div>
          <div className="form-group">
            <label className="form-label">Email *</label>
            <input id="user-email-input" type="email" className="form-input" placeholder="jane@example.com" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
          </div>
          <div className="form-group">
            <label className="form-label">Avatar Color</label>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {COLORS.map(c => (
                <div key={c} onClick={() => setForm(f => ({ ...f, avatar_color: c }))}
                  style={{ width: 32, height: 32, borderRadius: "50%", background: c, cursor: "pointer", border: form.avatar_color === c ? "3px solid var(--gray-800)" : "3px solid transparent", transition: "all .15s" }}
                  title={c}
                />
              ))}
            </div>
          </div>
          <div style={{ display: "flex", justifyContent: "center", marginBottom: 16 }}>
            <div className="avatar avatar-lg" style={{ background: form.avatar_color, width: 60, height: 60, fontSize: "1.2rem" }}>
              {form.name ? initials(form.name) : "?"}
            </div>
          </div>
          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button id="create-user-submit" type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Adding…" : "Add Member"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Users Tab ─────────────────────────────────────────────────────────────────
function UsersTab({ users, tasks, onAddUser, onDeleteUser }: {
  users: User[];
  tasks: Task[];
  onAddUser: () => void;
  onDeleteUser: (id: number) => void;
}) {
  const taskCountFor = (uid: number) => tasks.filter(t => t.assignee_id === uid).length;

  return (
    <div>
      <div className="topbar">
        <h1 className="topbar-title">Team Members</h1>
        <div className="topbar-actions">
          <button id="add-user-btn" className="btn btn-primary" onClick={onAddUser}><Icon.plus /> Add Member</button>
        </div>
      </div>
      {users.length === 0 ? (
        <div className="empty-state" style={{ paddingTop: 80 }}>
          <Icon.users />
          <p>No team members yet. Add one to get started!</p>
        </div>
      ) : (
        <div className="users-grid">
          {users.map(u => (
            <div key={u.id} className="user-card" id={`user-card-${u.id}`}>
              <div className="avatar avatar-lg" style={{ background: u.avatar_color, width: 56, height: 56, fontSize: "1.1rem" }}>{initials(u.name)}</div>
              <div className="user-card-name">{u.name}</div>
              <div className="user-card-email">{u.email}</div>
              <div className="user-card-tasks">{taskCountFor(u.id)} task{taskCountFor(u.id) !== 1 ? "s" : ""} assigned</div>
              <button className="btn btn-danger btn-sm" onClick={() => onDeleteUser(u.id)} id={`delete-user-${u.id}`}><Icon.trash /> Remove</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Main App ──────────────────────────────────────────────────────────────────
export default function Home() {
  const [tab, setTab] = useState<"tasks" | "users">("tasks");
  const [tasks, setTasks] = useState<Task[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Filters
  const [filterStatus, setFilterStatus] = useState<TaskStatus | "all">("all");
  const [filterAssignee, setFilterAssignee] = useState<number | "all">("all");

  // Modals
  const [createModalStatus, setCreateModalStatus] = useState<TaskStatus | null>(null);
  const [detailTask, setDetailTask] = useState<Task | null>(null);
  const [showCreateUser, setShowCreateUser] = useState(false);

  const fetchAll = useCallback(async () => {
    try {
      const [t, u] = await Promise.all([api.getTasks(), api.getUsers()]);
      setTasks(t);
      setUsers(u);
    } catch {
      setError("Cannot connect to the backend. Make sure it's running on http://localhost:8000");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // Filtered tasks
  const filteredTasks = tasks.filter(t => {
    if (filterStatus !== "all" && t.status !== filterStatus) return false;
    if (filterAssignee !== "all" && t.assignee_id !== filterAssignee) return false;
    return true;
  });

  const byStatus = (s: TaskStatus) => filteredTasks.filter(t => t.status === s);

  const stats = {
    todo: tasks.filter(t => t.status === "todo").length,
    inprogress: tasks.filter(t => t.status === "in-progress").length,
    done: tasks.filter(t => t.status === "done").length,
  };

  function handleTaskCreated(t: Task) {
    setTasks(prev => [t, ...prev]);
    setCreateModalStatus(null);
    fetchAll();
  }

  function handleTaskUpdated(t: Task) {
    setTasks(prev => prev.map(x => x.id === t.id ? t : x));
    if (detailTask?.id === t.id) setDetailTask(t);
  }

  function handleTaskDeleted(id: number) {
    setTasks(prev => prev.filter(t => t.id !== id));
  }

  function handleUserCreated(u: User) {
    setUsers(prev => [...prev, u]);
    setShowCreateUser(false);
  }

  async function handleDeleteUser(id: number) {
    if (!confirm("Remove this team member?")) return;
    await api.deleteUser(id);
    setUsers(prev => prev.filter(u => u.id !== id));
  }

  return (
    <div className="app-shell">
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="sidebar-logo">
          <Icon.logo />
          TaskFlow
        </div>
        <nav className="sidebar-nav">
          <div className="sidebar-section-label">Navigation</div>
          <button id="nav-tasks" className={`nav-item${tab === "tasks" ? " active" : ""}`} onClick={() => setTab("tasks")}>
            <Icon.tasks /> Tasks <span className="badge">{tasks.length}</span>
          </button>
          <button id="nav-users" className={`nav-item${tab === "users" ? " active" : ""}`} onClick={() => setTab("users")}>
            <Icon.users /> Team <span className="badge">{users.length}</span>
          </button>

          <div className="divider" style={{ margin: "16px 0", opacity: .2 }} />
          <div className="sidebar-section-label">My Status</div>

          {(["todo","in-progress","done"] as TaskStatus[]).map(s => (
            <button key={s} className={`nav-item${filterStatus === s && tab === "tasks" ? " active" : ""}`}
              onClick={() => { setFilterStatus(s); setTab("tasks"); }}
              id={`sidebar-filter-${s}`}
            >
              <span className={`status-dot ${s}`} style={{ width: 8, height: 8, flexShrink: 0 }} />
              {STATUS_LABELS[s]}
            </button>
          ))}
        </nav>
      </aside>

      {/* Main */}
      <main className="main-content">
        {tab === "tasks" ? (
          <>
            {/* Topbar */}
            <div className="topbar">
              <h1 className="topbar-title">Task Board</h1>
              <div className="topbar-actions">
                <button id="create-task-btn" className="btn btn-primary" onClick={() => setCreateModalStatus("todo")}>
                  <Icon.plus /> New Task
                </button>
              </div>
            </div>

            {/* Stats */}
            <div className="stats-row">
              <div className="stat-card">
                <div className="stat-icon red"><Icon.tasks /></div>
                <div><div className="stat-value">{stats.todo}</div><div className="stat-label">To Do</div></div>
              </div>
              <div className="stat-card">
                <div className="stat-icon amber">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="10" /><polyline points="12,6 12,12 16,14" /></svg>
                </div>
                <div><div className="stat-value">{stats.inprogress}</div><div className="stat-label">In Progress</div></div>
              </div>
              <div className="stat-card">
                <div className="stat-icon green">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><polyline points="20,6 9,17 4,12" /></svg>
                </div>
                <div><div className="stat-value">{stats.done}</div><div className="stat-label">Done</div></div>
              </div>
            </div>

            {/* Filters */}
            <div className="filters-bar">
              <Icon.filter />
              <span style={{ fontSize: ".82rem", fontWeight: 600, color: "var(--gray-500)" }}>Filter:</span>
              {(["all", "todo", "in-progress", "done"] as const).map(s => (
                <button key={s} id={`filter-${s}`} className={`filter-chip${filterStatus === s ? " active" : ""}`}
                  onClick={() => setFilterStatus(s)}>
                  {s === "all" ? "All Status" : STATUS_LABELS[s]}
                </button>
              ))}
              <div style={{ height: 20, width: 1, background: "var(--gray-200)" }} />
              <select id="filter-assignee" className="filter-select" value={filterAssignee} onChange={e => setFilterAssignee(e.target.value === "all" ? "all" : Number(e.target.value))}>
                <option value="all">All Assignees</option>
                {users.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select>
            </div>

            {/* Error / Loading */}
            {error && (
              <div style={{ margin: "24px 32px", padding: "16px 20px", background: "var(--red-50)", border: "1px solid var(--red-200)", borderRadius: "var(--radius)", color: "var(--red-700)", fontSize: ".9rem" }}>
                ⚠️ {error}
              </div>
            )}

            {loading ? (
              <div className="empty-state" style={{ paddingTop: 80 }}>
                <p>Loading tasks…</p>
              </div>
            ) : (
              <div className="board">
                {(["todo", "in-progress", "done"] as TaskStatus[]).map(s => (
                  <Column key={s} status={s} tasks={byStatus(s)} onCardClick={setDetailTask} onAddClick={setCreateModalStatus} />
                ))}
              </div>
            )}
          </>
        ) : (
          <UsersTab users={users} tasks={tasks} onAddUser={() => setShowCreateUser(true)} onDeleteUser={handleDeleteUser} />
        )}
      </main>

      {/* Modals */}
      {createModalStatus && (
        <CreateTaskModal users={users} defaultStatus={createModalStatus} onClose={() => setCreateModalStatus(null)} onCreated={handleTaskCreated} />
      )}
      {detailTask && (
        <TaskDetailModal task={detailTask} users={users} onClose={() => setDetailTask(null)} onUpdated={handleTaskUpdated} onDeleted={handleTaskDeleted} />
      )}
      {showCreateUser && (
        <CreateUserModal onClose={() => setShowCreateUser(false)} onCreated={handleUserCreated} />
      )}
    </div>
  );
}
