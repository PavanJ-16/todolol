from fastapi import FastAPI, Depends, HTTPException, Query, Header
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import text
from typing import List, Optional
from datetime import datetime, timezone

import models
import schemas
from database import get_db, engine, SessionLocal
from auth import hash_password, verify_password

models.Base.metadata.create_all(bind=engine)


def ensure_user_auth_columns():
    with engine.begin() as conn:
        cols = conn.execute(text("PRAGMA table_info(users)")).mappings().all()
        names = {col["name"] for col in cols}
        if "password_hash" not in names:
            conn.execute(text("ALTER TABLE users ADD COLUMN password_hash VARCHAR(255) NOT NULL DEFAULT ''"))
        if "role" not in names:
            conn.execute(text("ALTER TABLE users ADD COLUMN role VARCHAR(20) NOT NULL DEFAULT 'employee'"))


def backfill_existing_users_auth(db: Session):
    users = db.query(models.User).all()
    changed = False
    for index, user in enumerate(users):
        if not user.password_hash:
            user.password_hash = hash_password("password123")
            changed = True
        if not user.role:
            user.role = models.UserRole.manager if index == 0 else models.UserRole.employee
            changed = True
    if changed:
        db.commit()


ensure_user_auth_columns()
startup_db = SessionLocal()
try:
    backfill_existing_users_auth(startup_db)
finally:
    startup_db.close()

app = FastAPI(title="TaskFlow API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ─── Users ────────────────────────────────────────────────────────────────────


def get_current_user(
    x_user_id: Optional[int] = Header(default=None),
    db: Session = Depends(get_db),
):
    if x_user_id is None:
        raise HTTPException(status_code=401, detail="Missing authentication header")
    user = db.query(models.User).filter(models.User.id == x_user_id).first()
    if not user:
        raise HTTPException(status_code=401, detail="Invalid user")
    return user


def require_manager(user: models.User):
    if user.role != models.UserRole.manager:
        raise HTTPException(status_code=403, detail="Only managers can perform this action")


@app.post("/auth/signup", response_model=schemas.AuthResponse, status_code=201, tags=["Auth"])
def signup(payload: schemas.UserCreate, db: Session = Depends(get_db)):
    existing = db.query(models.User).filter(models.User.email == payload.email).first()
    if existing:
        raise HTTPException(status_code=409, detail="Email already registered")
    db_user = models.User(
        name=payload.name,
        email=payload.email,
        avatar_color=payload.avatar_color,
        role=payload.role,
        password_hash=hash_password(payload.password),
    )
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return {"user": db_user}


@app.post("/auth/login", response_model=schemas.AuthResponse, tags=["Auth"])
def login(payload: schemas.UserLogin, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.email == payload.email).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    return {"user": user}


@app.get("/auth/me", response_model=schemas.AuthResponse, tags=["Auth"])
def me(current_user: models.User = Depends(get_current_user)):
    return {"user": current_user}

@app.get("/users", response_model=List[schemas.UserOut], tags=["Users"])
def list_users(
    db: Session = Depends(get_db),
    _: models.User = Depends(get_current_user),
):
    return db.query(models.User).all()


@app.post("/users", response_model=schemas.UserOut, status_code=201, tags=["Users"])
def create_user(
    user: schemas.UserCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    require_manager(current_user)
    existing = db.query(models.User).filter(models.User.email == user.email).first()
    if existing:
        raise HTTPException(status_code=409, detail="Email already registered")
    db_user = models.User(
        name=user.name,
        email=user.email,
        avatar_color=user.avatar_color,
        role=user.role,
        password_hash=hash_password(user.password),
    )
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user


@app.get("/users/{user_id}", response_model=schemas.UserOut, tags=["Users"])
def get_user(
    user_id: int,
    db: Session = Depends(get_db),
    _: models.User = Depends(get_current_user),
):
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user


@app.delete("/users/{user_id}", status_code=204, tags=["Users"])
def delete_user(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    require_manager(current_user)
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    db.delete(user)
    db.commit()


# ─── Tasks ────────────────────────────────────────────────────────────────────

@app.get("/tasks", response_model=List[schemas.TaskOut], tags=["Tasks"])
def list_tasks(
    status: Optional[models.TaskStatus] = Query(None),
    assignee_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
    _: models.User = Depends(get_current_user),
):
    query = db.query(models.Task).options(
        joinedload(models.Task.assignee),
        joinedload(models.Task.creator),
        joinedload(models.Task.comments).joinedload(models.Comment.author),
    )
    if status:
        query = query.filter(models.Task.status == status)
    if assignee_id is not None:
        query = query.filter(models.Task.assignee_id == assignee_id)
    return query.order_by(models.Task.created_at.desc()).all()


@app.post("/tasks", response_model=schemas.TaskOut, status_code=201, tags=["Tasks"])
def create_task(
    task: schemas.TaskCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    require_manager(current_user)
    db_task = models.Task(
        title=task.title,
        description=task.description,
        due_date=task.due_date,
        assignee_id=task.assignee_id,
        creator_id=current_user.id,
    )
    db.add(db_task)
    db.commit()
    db.refresh(db_task)
    return db.query(models.Task).options(
        joinedload(models.Task.assignee),
        joinedload(models.Task.creator),
        joinedload(models.Task.comments).joinedload(models.Comment.author),
    ).filter(models.Task.id == db_task.id).first()


@app.get("/tasks/{task_id}", response_model=schemas.TaskOut, tags=["Tasks"])
def get_task(
    task_id: int,
    db: Session = Depends(get_db),
    _: models.User = Depends(get_current_user),
):
    task = db.query(models.Task).options(
        joinedload(models.Task.assignee),
        joinedload(models.Task.creator),
        joinedload(models.Task.comments).joinedload(models.Comment.author),
    ).filter(models.Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    return task


@app.patch("/tasks/{task_id}", response_model=schemas.TaskOut, tags=["Tasks"])
def update_task(
    task_id: int,
    updates: schemas.TaskUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    task = db.query(models.Task).filter(models.Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    update_data = updates.model_dump(exclude_unset=True)

    if current_user.role == models.UserRole.employee:
        non_status_fields = {k for k in update_data.keys() if k != "status"}
        if non_status_fields:
            raise HTTPException(status_code=403, detail="Employees can only update task status")
        if task.assignee_id != current_user.id:
            raise HTTPException(status_code=403, detail="Employees can only update their assigned tasks")

    for field, value in update_data.items():
        setattr(task, field, value)
    task.updated_at = datetime.now(timezone.utc)
    db.commit()
    return db.query(models.Task).options(
        joinedload(models.Task.assignee),
        joinedload(models.Task.creator),
        joinedload(models.Task.comments).joinedload(models.Comment.author),
    ).filter(models.Task.id == task_id).first()


@app.delete("/tasks/{task_id}", status_code=204, tags=["Tasks"])
def delete_task(
    task_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    require_manager(current_user)
    task = db.query(models.Task).filter(models.Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    db.delete(task)
    db.commit()


# ─── Comments ─────────────────────────────────────────────────────────────────

@app.get("/tasks/{task_id}/comments", response_model=List[schemas.CommentOut], tags=["Comments"])
def list_comments(
    task_id: int,
    db: Session = Depends(get_db),
    _: models.User = Depends(get_current_user),
):
    task = db.query(models.Task).filter(models.Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    return db.query(models.Comment).options(
        joinedload(models.Comment.author)
    ).filter(models.Comment.task_id == task_id).order_by(models.Comment.created_at).all()


@app.post("/tasks/{task_id}/comments", response_model=schemas.CommentOut, status_code=201, tags=["Comments"])
def create_comment(
    task_id: int,
    comment: schemas.CommentCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    task = db.query(models.Task).filter(models.Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    db_comment = models.Comment(task_id=task_id, content=comment.content, author_id=current_user.id)
    db.add(db_comment)
    db.commit()
    db.refresh(db_comment)
    return db.query(models.Comment).options(
        joinedload(models.Comment.author)
    ).filter(models.Comment.id == db_comment.id).first()


@app.delete("/tasks/{task_id}/comments/{comment_id}", status_code=204, tags=["Comments"])
def delete_comment(
    task_id: int,
    comment_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    comment = db.query(models.Comment).filter(
        models.Comment.id == comment_id,
        models.Comment.task_id == task_id
    ).first()
    if not comment:
        raise HTTPException(status_code=404, detail="Comment not found")
    if current_user.role != models.UserRole.manager and comment.author_id != current_user.id:
        raise HTTPException(status_code=403, detail="You can only delete your own comments")
    db.delete(comment)
    db.commit()


# ─── Health ───────────────────────────────────────────────────────────────────

@app.get("/health", tags=["Health"])
def health():
    return {"status": "ok"}
