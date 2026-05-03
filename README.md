# TaskFlow — Team Task Manager

A full-stack team task manager with role-based access control, project management, kanban boards, and real-time progress tracking.

## 🚀 Live Demo
> Deploy to Railway and add your URL here.

## ✨ Features
- **Authentication** — JWT-based signup/login; first user auto-becomes Admin
- **Role-Based Access** — Admin (full access) vs Member (project-scoped)
- **Project Management** — Create, edit, delete projects; manage team members
- **Task Tracking** — Kanban board (To Do → In Progress → Review → Done)
- **Dashboard** — Stats, recent activity, overdue alerts, progress charts
- **Comments** — Per-task threaded comments
- **Responsive** — Works on mobile & desktop

## 🛠️ Tech Stack
| Layer | Technology |
|-------|-----------|
| Backend | Node.js + Express |
| Database | SQLite (via sqlite3) |
| Auth | JWT + bcryptjs |
| Frontend | Vanilla HTML/CSS/JS (SPA) |

## ⚙️ Local Setup

```bash
# 1. Clone the repo
git clone <your-repo-url>
cd task-manager

# 2. Install dependencies
npm install

# 3. Start server
npm start
# → http://localhost:3000
```

## 🌐 Deploy to Railway

1. Push code to GitHub
2. Go to [railway.app](https://railway.app) → New Project → Deploy from GitHub
3. Select your repo → Railway auto-detects Node.js
4. Set env variable: `JWT_SECRET=your_secret_here`
5. Done! Your live URL appears in the Railway dashboard.

## 🔑 API Endpoints

### Auth
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/signup` | Register user |
| POST | `/api/auth/login` | Login |
| GET | `/api/auth/me` | Current user |

### Projects
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/projects` | List projects |
| POST | `/api/projects` | Create project |
| GET | `/api/projects/:id` | Project detail |
| PUT | `/api/projects/:id` | Update project |
| DELETE | `/api/projects/:id` | Delete project |
| POST | `/api/projects/:id/members` | Add member |
| DELETE | `/api/projects/:id/members/:userId` | Remove member |

### Tasks
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/tasks` | List tasks (filterable) |
| GET | `/api/tasks/dashboard` | Dashboard stats |
| POST | `/api/tasks` | Create task |
| GET | `/api/tasks/:id` | Task detail + comments |
| PUT | `/api/tasks/:id` | Update task |
| DELETE | `/api/tasks/:id` | Delete task |
| POST | `/api/tasks/:id/comments` | Add comment |

## 👥 Roles
| Action | Admin | Project Admin | Member |
|--------|-------|---------------|--------|
| View all projects | ✅ | ❌ | ❌ |
| Create project | ✅ | ✅ | ✅ |
| Add/remove members | ✅ | ✅ | ❌ |
| Create tasks | ✅ | ✅ | ✅ |
| Edit any task | ✅ | ✅ | ❌ |
| Update own task status | ✅ | ✅ | ✅ |
| View team (all users) | ✅ | ❌ | ❌ |

## 📁 Project Structure
```
task-manager/
├── backend/
│   ├── server.js          # Express entry point
│   ├── database.js        # SQLite setup
│   ├── middleware/
│   │   └── auth.js        # JWT middleware
│   └── routes/
│       ├── auth.js
│       ├── users.js
│       ├── projects.js
│       └── tasks.js
├── frontend/
│   ├── index.html         # SPA shell
│   ├── style.css          # Dark theme styles
│   ├── api.js             # API client
│   └── app.js             # App logic
├── package.json
├── Procfile               # Railway deployment
└── README.md
```
