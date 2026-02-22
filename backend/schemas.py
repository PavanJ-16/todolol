from pydantic import BaseModel, EmailStr
from typing import Optional, List
from datetime import datetime
from models import TaskStatus


# ─── User Schemas ────────────────────────────────────────────────────────────

class UserBase(BaseModel):
    name: str
    email: str
    avatar_color: Optional[str] = "#c0392b"


class UserCreate(UserBase):
    pass


class UserOut(UserBase):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True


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
    title: Optional[str] = None
    description: Optional[str] = None
    status: Optional[TaskStatus] = None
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
