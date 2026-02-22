# TaskFlow 🗂️

A full-stack task management app with a Kanban board, team assignment, comments, and filtering.

## Tech Stack

| Layer    | Technology                          |
| -------- | ----------------------------------- |
| Frontend | Next.js 16 (App Router, TypeScript) |
| Backend  | FastAPI (Python)                    |
| Database | SQLite via SQLAlchemy               |
| Styling  | Vanilla CSS (red & white theme)     |

---

## Features

- ✅ **Create tasks** with title, description, and due date
- 👤 **Assign tasks** to team members
- 🔄 **Status flow**: To Do → In Progress → Done
- 💬 **Comments** on tasks with author attribution
- 🔍 **Filter** tasks by status or assignee
- 📊 **Stats bar** showing task counts per status
- ⚠️ **Overdue indicators** on past-due tasks
- 🎨 **Premium red & white UI** with smooth animations

---

## Getting Started

### 1. Backend

```bash
cd backend
python -m venv venv
.\venv\Scripts\activate       # Windows
# source venv/bin/activate    # Mac / Linux
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

Optionally seed sample data:

```bash
python seed.py
```

API docs available at: http://localhost:8000/docs

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

Open: http://localhost:3000

---

## API Endpoints

| Method | Endpoint                            | Description              |
| ------ | ----------------------------------- | ------------------------ |
| GET    | `/users`                            | List all users           |
| POST   | `/users`                            | Create a user            |
| DELETE | `/users/{id}`                       | Delete a user            |
| GET    | `/tasks?status=&assignee_id=`       | List tasks (with filter) |
| POST   | `/tasks`                            | Create a task            |
| PATCH  | `/tasks/{id}`                       | Update a task            |
| DELETE | `/tasks/{id}`                       | Delete a task            |
| GET    | `/tasks/{id}/comments`              | List comments            |
| POST   | `/tasks/{id}/comments`              | Add a comment            |
| DELETE | `/tasks/{id}/comments/{comment_id}` | Delete a comment         |

---

## Project Structure

```
todo app/
├── backend/
│   ├── main.py          # FastAPI routes
│   ├── models.py        # SQLAlchemy ORM models
│   ├── schemas.py       # Pydantic schemas
│   ├── database.py      # DB engine & session
│   ├── seed.py          # Sample data seeder
│   └── requirements.txt
└── frontend/
    ├── app/
    │   ├── page.tsx     # Main Kanban board UI
    │   ├── layout.tsx   # Root layout
    │   └── globals.css  # Design system & styles
    └── lib/
        └── api.ts       # Typed API client
```
