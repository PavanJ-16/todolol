"""Seed the database with sample data for development."""
import sys
import os
sys.path.insert(0, os.path.dirname(__file__))

from database import SessionLocal, engine
import models
from auth import hash_password

models.Base.metadata.create_all(bind=engine)


def seed():
    db = SessionLocal()
    try:
        # Skip if already seeded
        if db.query(models.User).count() > 0:
            print("Database already has data. Skipping seed.")
            return

        # Users
        users_data = [
            {
                "name": "Alice Johnson",
                "email": "alice@taskflow.com",
                "avatar_color": "#c0392b",
                "role": models.UserRole.manager,
                "password_hash": hash_password("alice123"),
            },
            {
                "name": "Bob Martinez",
                "email": "bob@taskflow.com",
                "avatar_color": "#2980b9",
                "role": models.UserRole.employee,
                "password_hash": hash_password("bob123"),
            },
            {
                "name": "Carol Kim",
                "email": "carol@taskflow.com",
                "avatar_color": "#8e44ad",
                "role": models.UserRole.employee,
                "password_hash": hash_password("carol123"),
            },
        ]
        users = [models.User(**u) for u in users_data]
        db.add_all(users)
        db.flush()

        # Tasks
        from datetime import datetime, timedelta, timezone
        now = datetime.now(timezone.utc)
        tasks_data = [
            {"title": "Design landing page mockup",    "description": "Create Figma wireframes for the new marketing site.",   "status": models.TaskStatus.todo,        "due_date": now + timedelta(days=3),  "assignee_id": users[0].id, "creator_id": users[1].id},
            {"title": "Set up CI/CD pipeline",         "description": "Configure GitHub Actions for automated testing.",        "status": models.TaskStatus.in_progress, "due_date": now + timedelta(days=1),  "assignee_id": users[1].id, "creator_id": users[0].id},
            {"title": "Write API documentation",       "description": "Document all endpoints with OpenAPI spec.",              "status": models.TaskStatus.todo,        "due_date": now + timedelta(days=7),  "assignee_id": users[2].id, "creator_id": users[0].id},
            {"title": "Fix login bug on mobile",       "description": "Users report sign-in fails on iOS Safari.",             "status": models.TaskStatus.in_progress, "due_date": now - timedelta(days=1),  "assignee_id": users[0].id, "creator_id": users[2].id},
            {"title": "Code review: auth module",      "description": "Review PR #42 for the new OAuth flow.",                 "status": models.TaskStatus.done,        "due_date": now - timedelta(days=2),  "assignee_id": users[1].id, "creator_id": users[0].id},
            {"title": "Deploy staging environment",    "description": "Push latest build to staging for QA sign-off.",         "status": models.TaskStatus.done,        "due_date": now - timedelta(days=5),  "assignee_id": users[2].id, "creator_id": users[1].id},
        ]
        tasks = [models.Task(**t) for t in tasks_data]
        db.add_all(tasks)
        db.flush()

        # Comments
        comments_data = [
            {"content": "Wireframes look great! Approved.",          "task_id": tasks[0].id, "author_id": users[1].id},
            {"content": "Need to check mobile breakpoints too.",      "task_id": tasks[0].id, "author_id": users[2].id},
            {"content": "Tests are failing on the deploy step.",      "task_id": tasks[1].id, "author_id": users[0].id},
            {"content": "Repro'd on iPhone 14 – hotfix incoming.",    "task_id": tasks[3].id, "author_id": users[2].id},
        ]
        db.add_all([models.Comment(**c) for c in comments_data])
        db.commit()
        print("✅ Seeded database with sample data!")
    except Exception as e:
        db.rollback()
        print(f"❌ Seed failed: {e}")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    seed()
