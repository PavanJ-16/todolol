from fastapi import FastAPI, Depends, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session, joinedload
from typing import List, Optional
from datetime import datetime, timezone

import models
import schemas
from database import get_db, engine

models.Base.metadata.create_all(bind=engine)

app = FastAPI(title="TaskFlow API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ─── Users ────────────────────────────────────────────────────────────────────

@app.get("/users", response_model=List[schemas.UserOut], tags=["Users"])
def list_users(db: Session = Depends(get_db)):
    return db.query(models.User).all()


@app.post("/users", response_model=schemas.UserOut, status_code=201, tags=["Users"])
def create_user(user: schemas.UserCreate, db: Session = Depends(get_db)):
    existing = db.query(models.User).filter(models.User.email == user.email).first()
    if existing:
        raise HTTPException(status_code=409, detail="Email already registered")
    db_user = models.User(**user.model_dump())
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user


@app.get("/users/{user_id}", response_model=schemas.UserOut, tags=["Users"])
def get_user(user_id: int, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user


@app.delete("/users/{user_id}", status_code=204, tags=["Users"])
def delete_user(user_id: int, db: Session = Depends(get_db)):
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
    db: Session = Depends(get_db)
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
def create_task(task: schemas.TaskCreate, db: Session = Depends(get_db)):
    db_task = models.Task(**task.model_dump())
    db.add(db_task)
    db.commit()
    db.refresh(db_task)
    return db.query(models.Task).options(
        joinedload(models.Task.assignee),
        joinedload(models.Task.creator),
        joinedload(models.Task.comments).joinedload(models.Comment.author),
    ).filter(models.Task.id == db_task.id).first()


@app.get("/tasks/{task_id}", response_model=schemas.TaskOut, tags=["Tasks"])
def get_task(task_id: int, db: Session = Depends(get_db)):
    task = db.query(models.Task).options(
        joinedload(models.Task.assignee),
        joinedload(models.Task.creator),
        joinedload(models.Task.comments).joinedload(models.Comment.author),
    ).filter(models.Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    return task


@app.patch("/tasks/{task_id}", response_model=schemas.TaskOut, tags=["Tasks"])
def update_task(task_id: int, updates: schemas.TaskUpdate, db: Session = Depends(get_db)):
    task = db.query(models.Task).filter(models.Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    update_data = updates.model_dump(exclude_unset=True)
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
def delete_task(task_id: int, db: Session = Depends(get_db)):
    task = db.query(models.Task).filter(models.Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    db.delete(task)
    db.commit()


# ─── Comments ─────────────────────────────────────────────────────────────────

@app.get("/tasks/{task_id}/comments", response_model=List[schemas.CommentOut], tags=["Comments"])
def list_comments(task_id: int, db: Session = Depends(get_db)):
    task = db.query(models.Task).filter(models.Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    return db.query(models.Comment).options(
        joinedload(models.Comment.author)
    ).filter(models.Comment.task_id == task_id).order_by(models.Comment.created_at).all()


@app.post("/tasks/{task_id}/comments", response_model=schemas.CommentOut, status_code=201, tags=["Comments"])
def create_comment(task_id: int, comment: schemas.CommentCreate, db: Session = Depends(get_db)):
    task = db.query(models.Task).filter(models.Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    db_comment = models.Comment(task_id=task_id, **comment.model_dump())
    db.add(db_comment)
    db.commit()
    db.refresh(db_comment)
    return db.query(models.Comment).options(
        joinedload(models.Comment.author)
    ).filter(models.Comment.id == db_comment.id).first()


@app.delete("/tasks/{task_id}/comments/{comment_id}", status_code=204, tags=["Comments"])
def delete_comment(task_id: int, comment_id: int, db: Session = Depends(get_db)):
    comment = db.query(models.Comment).filter(
        models.Comment.id == comment_id,
        models.Comment.task_id == task_id
    ).first()
    if not comment:
        raise HTTPException(status_code=404, detail="Comment not found")
    db.delete(comment)
    db.commit()


# ─── Health ───────────────────────────────────────────────────────────────────

@app.get("/health", tags=["Health"])
def health():
    return {"status": "ok"}
