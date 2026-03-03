from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime
from models import TaskStatus, UserRole


# ─── User Schemas ────────────────────────────────────────────────────────────

class UserBase(BaseModel):
    name: str
    email: str
    role: UserRole = UserRole.employee
    avatar_color: Optional[str] = "#c0392b"


class UserCreate(UserBase):
    password: str


class UserLogin(BaseModel):
    email: str
    password: str


class UserOut(UserBase):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True


class AuthResponse(BaseModel):
    user: UserOut


# ─── Comment Schemas ──────────────────────────────────────────────────────────

class CommentBase(BaseModel):
    content: str
    author_id: Optional[int] = None


class CommentCreate(CommentBase):
    pass


class CommentOut(CommentBase):
    id: int
    task_id: int
    created_at: datetime
    author: Optional[UserOut] = None

    class Config:
        from_attributes = True


# ─── Task Schemas ─────────────────────────────────────────────────────────────

class TaskBase(BaseModel):
    title: str
    description: Optional[str] = None
    due_date: Optional[datetime] = None
    assignee_id: Optional[int] = None
    creator_id: Optional[int] = None


class TaskCreate(TaskBase):
    pass


class TaskUpdate(BaseModel):
    status: Optional[TaskStatus] = None
    title: Optional[str] = None
    description: Optional[str] = None
    due_date: Optional[datetime] = None
    assignee_id: Optional[int] = None


class TaskOut(TaskBase):
    id: int
    status: TaskStatus
    created_at: datetime
    updated_at: datetime
    assignee: Optional[UserOut] = None
    creator: Optional[UserOut] = None
    comments: List[CommentOut] = []

    class Config:
        from_attributes = True
