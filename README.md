# TaskFlow ??? Creative Production & Task Management (MERN)

TaskFlow is a full-stack project, task, and creative production management platform built with the MERN stack (MongoDB Atlas, Express 5, React 19 + Vite, Node.js 24, Tailwind CSS 4) using JavaScript ES modules.

---

## 1. Project Overview
TaskFlow enables creative studios, production teams, and general business teams to plan projects, organize work across four creative production stages (**Pre-production ??? Production ??? Post-production ??? Distribution**), collaborate on tasks via a drag-and-drop Kanban board, track discussions and audit history, and monitor real-time analytics grounded directly in MongoDB.

## 2. Main Features
- **Authentication & Authorization:** `bcryptjs` hashing (cost 12), JWT in `HttpOnly` cookies (with Bearer fallback), account-status checks, privilege-escalation protection on signup, global RBAC (`ADMIN`, `PROJECT_MANAGER`, `TEAM_MEMBER`), and separate project-level roles.
- **Project & Team Management:** Full CRUD, cover image URLs, 6 project categories, search/filter/sort, cascading delete, member invitations/role management, team directory, member profiles, and aggregated workload/completion stats.
- **Task Management:** Full CRUD, multi-assignee support (validated against project membership), priorities (`LOW`, `MEDIUM`, `HIGH`, `URGENT`), statuses (`TODO`, `IN_PROGRESS`, `IN_REVIEW`, `DONE`), tags, start/due dates, overdue & pending detection, ReDoS-safe search, sorting, and pagination.
- **Advanced Kanban Board (`dnd-kit`):** Four-column drag-and-drop board with optimistic UI updates, targeted per-card rollback on API failure, permission locking, priority/assignee/project filters, and activity persistence.
- **Comments & Activity History:** Ownership-enforced task discussions (`edited` indicator, avatars, relative timestamps) and a centralized backend `activityService` recording 16 domain actions with `previousValue`/`newValue` diffs and readable summaries.
- **Dashboard, Analytics & Search (Recharts):** Clickable KPI cards linked to filtered views, lazy-loaded code-split Recharts visualizations (status donut, priority bar, team productivity stacked bar), upcoming deadlines with 5 urgency tiers, debounced global task/project search, active filter chips, and clear-all controls.
- **Creative Production Workflow:** 4 ready-made templates (`Full Film Production`, `OTT Content Launch`, `Video Editing & Post Sprint`, `Marketing Campaign Launch`), editable stage-wise task customizer, proportional stage due dates, live stage progress cards, and stage badges across tasks & Kanban.
- **In-App Notifications:** Database-backed notifications for project invitations, task assignments, new comments, and deduplicated 24h upcoming/overdue deadline alerts, with unread badge sync and mark-read controls.
- **SaaS UI Shell:** Collapsible dark navy sidebar (`#0f172a`), clean light workspace, header breadcrumbs, quick search, notification bell, profile dropdown, mobile/tablet slide-over drawer, toast system, loading skeletons, and empty/error states.

## AI Project Planner
- The planner is available as a project-manager action on the project details page.
- Mock mode is the default and deterministic. It requires no API key and is what the deployed app runs.
- Live mode (Anthropic) is implemented and covered by stub-based tests. It has not been verified against the live API, and the live key is not configured on the deployed app.
- Security design: the API key is read only on the server; plan output is validated against a strict schema before use; the planner does not write to the database; the user reviews each task before creating it; requests are rate-limited to 10 per user per hour, in memory.
- Required variables for live mode (names only, no values): `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`, `AI_PLANNER_MODE`, `AI_PLANNER_TIMEOUT_MS`.

## 3. Technology Stack
- **Frontend:** React 19, Vite 8, Tailwind CSS 4, React Router 7, Axios, `@dnd-kit/core`, Recharts, Lucide React
- **Backend:** Node.js (ESM), Express 5, Mongoose 9, `bcryptjs`, `jsonwebtoken`, `cookie-parser`, `cors`, `helmet`, `morgan`, `dotenv`
- **Database:** MongoDB Atlas

## 4. Architecture Overview
```text
Browser (React SPA, Vercel)
   ???  Axios (withCredentials: true)
   ???
Express 5 REST API (Render)
   ????????? Helmet + Morgan + Allowlisted CORS + JSON Parser + Cookie Parser
   ????????? Auth & Project-Level RBAC Middleware
   ????????? Domain Controllers + Centralized activityService & notificationService
   ????????? Mongoose 9 ODM (connection pooling + indexes)
          ???
          ???
   MongoDB Atlas (taskflow database)
```

## 5. Folder Structure
```text
.
????????? client/                     # React + Vite + Tailwind frontend
???   ????????? vercel.json             # SPA fallback rewrite for Vercel
???   ????????? .env.example
???   ????????? src/
???       ????????? api/                # Axios client & domain API wrappers
???       ????????? components/         # AppShell, modals, badges, charts, kanban, UI kit
???       ????????? constants/          # Role, project, task, stage enums/labels
???       ????????? context/            # AuthContext
???       ????????? hooks/              # useDebouncedValue
???       ????????? pages/              # Route views (Dashboard, Projects, Tasks, Board, Team, etc.)
???       ????????? utils/              # relativeTime helpers
????????? server/                     # Node.js + Express + Mongoose backend
???   ????????? .env.example
???   ????????? src/
???       ????????? config/             # env.js, db.js
???       ????????? constants/          # enums.js, productionTemplates.js
???       ????????? controllers/        # Auth, Project, Team, Task, Comment, Dashboard, Notification
???       ????????? middleware/         # auth, projectAuth, errorHandler, requestLogger, validateObjectId
???       ????????? models/             # User, Project, Task, Comment, Activity, Notification
???       ????????? routes/             # Express route modules
???       ????????? services/           # activityService.js, notificationService.js
???       ????????? utils/              # ApiError, token, sanitizeUser, validators
????????? docs/
???   ????????? API.md                  # Human-readable REST API reference
???   ????????? openapi.yaml            # OpenAPI 3.0.3 specification
????????? render.yaml                 # Render backend deployment Blueprint
????????? PROJECT_STATUS.md           # Phase tracking, test results & remaining items
????????? package.json                # Root convenience scripts
```

## 6. Database Models
- **`User`**: `name`, `email` (unique), `password` (bcrypt, `select: false`), `globalRole`, `avatar`, `isActive`
- **`Project`**: `title`, `description`, `coverImage`, `category`, `owner`, `members` (`{ user, role, joinedAt }`), `startDate`, `deadline`, `status`, `templateKey`
- **`Task`**: `title`, `description`, `project`, `assignedUsers[]`, `createdBy`, `priority`, `status`, `stage`, `startDate`, `dueDate`, `tags[]`
- **`Comment`**: `task`, `author`, `content`
- **`Activity`**: `project`, `actor`, `action`, `entityType`, `entityId`, `previousValue`, `newValue`, `details`
- **`Notification`**: `recipient`, `type`, `message`, `relatedProject`, `relatedTask`, `isRead`

All models include `timestamps: true`, validation, references, and indexes.

## 7. Environment Configuration
Never commit `.env` files. Copy templates and fill in real values locally or in your host's secret manager:

**`server/.env`** (from `server/.env.example`):
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/taskflow?retryWrites=true&w=majority&appName=TaskFlow
CLIENT_URL=http://localhost:5173
JWT_SECRET=<64-char-random-hex-secret>
JWT_EXPIRES_IN=7d
COOKIE_NAME=taskflow_token
COOKIE_SAME_SITE=lax
```

**`client/.env`** (from `client/.env.example`):
```env
# Use /api locally (uses Vite dev proxy); use full API URL in cross-origin production
VITE_API_BASE_URL=/api
```

## Creating an admin account

Set ADMIN_SEED_EMAIL and ADMIN_SEED_PASSWORD in server/.env for a local setup, or provide them as environment variables for a one-off deployed run. Optionally set ADMIN_SEED_NAME and ADMIN_SEED_RESET_PASSWORD=true.

`ash
cd server
npm run seed:admin
` 

Use an example placeholder such as example@example.com when documenting an account. Never store the password in the repository. The seed script is idempotent and only resets an existing password when ADMIN_SEED_RESET_PASSWORD is exactly 	rue. It needs a database connection, so run it from a machine that can reach MongoDB Atlas.

## 8. Installation Instructions
```bash
npm run install:all
```

## 9. Local Development Commands
Run from the repository root:
- `npm run dev:server` ??? Start Express backend with `node --watch` (`http://localhost:5000`)
- `npm run dev:client` ??? Start Vite frontend (`http://localhost:5173`, proxies `/api` to `:5000`)
- `npm run start:server` ??? Run backend in standard mode
- `npm run build:client` ??? Build production frontend bundle (`client/dist`)
- `npm run preview:client` ??? Preview production frontend build

## 10. API Documentation Reference
- Markdown reference: [`docs/API.md`](./docs/API.md)
- OpenAPI 3.0.3 spec: [`docs/openapi.yaml`](./docs/openapi.yaml)
- Health endpoint: `GET /api/health`

## 11. Deployment Instructions

### Backend (Render)
1. Push repository to GitHub (confirm `.env` is ignored).
2. In Render, create a new **Web Service** (or use included [`render.yaml`](./render.yaml) Blueprint):
   - Root Directory: `server`
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Health Check Path: `/api/health`
3. Configure Environment Variables in Render:
   - `NODE_ENV=production`
   - `MONGODB_URI=<your MongoDB Atlas URI targeting /taskflow>`
   - `JWT_SECRET=<strong random secret>`
   - `JWT_EXPIRES_IN=7d`
   - `COOKIE_NAME=taskflow_token`
   - `COOKIE_SAME_SITE=none` *(required for cross-origin Vercel ??? Render `HttpOnly` cookies over HTTPS)*
   - `CLIENT_URL=https://<your-vercel-app>.vercel.app`
4. Verify `https://<your-render-service>.onrender.com/api/health` returns `"database": "connected"`.

### Frontend (Vercel)
1. Import repository in Vercel with Root Directory: `client` (framework preset: **Vite**).
2. `client/vercel.json` handles SPA route rewrites automatically.
3. Set Environment Variable:
   - `VITE_API_BASE_URL=https://<your-render-service>.onrender.com/api`
4. Deploy, then update `CLIENT_URL` on Render if your final Vercel URL differs.
5. Verify registration, login (cookie persistence), project creation, tasks, Kanban moves, and analytics on the live URLs.

## 12. Screenshots
*(Add final deployed screenshots to `docs/screenshots/` after deployment approval.)*

- Dashboard (Analytics & Recharts)
- Creative Production Template Creator & 4-Stage Progress
- Drag-and-Drop Kanban Board
- Task Discussions & Activity Timeline
- Notifications & Mobile Slide-Over Sidebar

## 13. Future Improvements
- Full user-management CRUD inside the `ADMIN` console (`/admin`).
- Profile avatar upload (e.g., Cloudinary/S3) and password-change flow inside `/settings`.
- Route-level `React.lazy` code-splitting to bring the main JS bundle under 500 kB.
- Replace native `window.confirm` prompts with the existing `ConfirmModal` component.
- Real-time updates via Socket.IO for live Kanban and notification delivery.
- Automated CI workflow (GitHub Actions) running tests and production builds on PRs.
