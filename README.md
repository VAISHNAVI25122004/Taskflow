# TaskFlow - Creative Production & Task Management (MERN)

TaskFlow is a full-stack project, task, and creative production management platform built with the MERN stack (MongoDB Atlas, Express 5, React 19 + Vite, Node.js, Tailwind CSS 4) using JavaScript ES modules.

## Live Deployment

- **GitHub Repository:** https://github.com/VAISHNAVI25122004/Taskflow
- **Frontend (Vercel):** https://taskflow-inky-rho.vercel.app
- **Backend API (Render):** https://taskflow-api-42uf.onrender.com
- **Health Endpoint:** https://taskflow-api-42uf.onrender.com/api/health

---

## 1. Project Overview

TaskFlow enables creative studios, production teams, and general business teams to plan projects, organize work across four creative production stages (**Pre-production -> Production -> Post-production -> Distribution**), collaborate on tasks via a drag-and-drop Kanban board, track discussions and audit history, and monitor analytics grounded directly in MongoDB.

## 2. Implemented & Deployed Features

The following features are implemented on `main` and deployed to Vercel and Render:

- **Authentication & Authorization:** `bcryptjs` password hashing (cost 12), JWT stored in `HttpOnly` cookies (with Bearer token fallback), account-status checks, signup role-escalation protection, global RBAC (`ADMIN`, `PROJECT_MANAGER`, `TEAM_MEMBER`), and separate project-level roles.
- **Project & Team Management:** Full CRUD, cover image URLs, 6 project categories, search/filter/sort, cascading delete, direct member management and project-level roles, team directory, member profiles, and aggregated workload/completion statistics.
- **Task Management:** Full CRUD, multi-assignee support (validated against project membership), priorities (`LOW`, `MEDIUM`, `HIGH`, `URGENT`), statuses (`TODO`, `IN_PROGRESS`, `IN_REVIEW`, `DONE`), tags, start/due dates, overdue and pending detection, ReDoS-safe search, sorting, and pagination.
- **Advanced Kanban Board (`@dnd-kit/core`):** Four-column drag-and-drop board with optimistic UI updates, targeted per-card rollback on API failure, permission enforcement, priority/assignee/project filters, and activity persistence.
- **Comments & Activity History:** Ownership-enforced task discussions (edit indicator, avatars, relative timestamps) and a centralized backend `activityService` recording project, membership, task, and comment events with `previousValue`/`newValue` diffs.
- **Dashboard & Analytics (Recharts):** Clickable KPI cards linked to filtered views, lazy-loaded Recharts visualizations (status distribution, priority distribution, team productivity), upcoming deadlines with urgency indicators, debounced task/project search, active filter chips, and clear-all controls.
- **Creative Production Workflow:** Four ready-made templates (`Full Film Production`, `OTT Content Launch`, `Video Editing & Post Sprint`, `Marketing Campaign Launch`), editable stage-wise task customizer, proportional stage due dates, live stage progress cards, and stage badges across tasks and Kanban.
- **In-App Notifications:** Database-backed notifications for project invitations/membership, task assignments, new comments, and deadline alerts, with unread badge sync and mark-read controls.
- **SaaS UI Shell:** Collapsible dark navy sidebar (`#0f172a`), clean light workspace, header breadcrumbs, quick task search, notification indicator, profile dropdown (`role="menu"` / `role="menuitem"`), mobile/tablet slide-over drawer, toast notifications, loading skeletons, and empty/error states.
- **Admin Console (access-gated view):** Route-protected `/admin` view accessible only to `ADMIN` accounts. Full user-management CRUD is listed under Future Improvements below and is not deployed on `main`.

## 3. AI Project Planner

- Available as a `PROJECT_MANAGER` / owner / `ADMIN` action on the project details page.
- **Deployed mode is `mock`:** deterministic, requires no API key, returns 8 tasks across all 4 production stages with stage-proportional due dates (falling back to a 28-day window when no project deadline is set), and lets the user edit or remove draft tasks before creating them.
- **Live mode (Anthropic SDK):** implemented in code and covered by stub-based unit tests, **but has NOT been verified against the live Anthropic API** and no `ANTHROPIC_API_KEY` is configured on the deployed backend.
- **Security design:** API key is read only on the server; generated plan output is validated against a strict schema before use; generating a draft never writes to MongoDB; requests are rate-limited in memory to 10 per user per hour.
- **Live mode environment variable names (no values):** `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`, `AI_PLANNER_MODE`, `AI_PLANNER_TIMEOUT_MS`.

## 4. Technology Stack

- **Frontend:** React 19, Vite 8, Tailwind CSS 4, React Router 7, Axios, `@dnd-kit/core`, Recharts, Lucide React
- **Backend:** Node.js (ESM), Express 5, Mongoose 9, `@anthropic-ai/sdk`, `bcryptjs`, `jsonwebtoken`, `cookie-parser`, `cors`, `helmet`, `morgan`, `dotenv`
- **Database:** MongoDB Atlas
- **Testing:** Vitest (server unit tests), Playwright (live E2E and cross-role verification reports)

## 5. Architecture Overview

```mermaid
flowchart TB
  Browser["Browser (React 19 + Vite SPA on Vercel)"]
  API["Express 5 REST API (Render)"]
  MW["Helmet + Morgan + Allowlisted CORS + JSON & Cookie Parser"]
  Auth["JWT Cookie / Bearer Auth + Project-Level RBAC"]
  Ctrl["Domain Controllers + activityService & notificationService"]
  AI["AI Planner Service (mock default / Anthropic live optional)"]
  DB[("MongoDB Atlas (taskflow database)")]

  Browser -->|"Axios (withCredentials: true)"| API
  API --> MW --> Auth --> Ctrl
  Ctrl --> AI
  Ctrl -->|"Mongoose 9 ODM"| DB
```

## 6. Folder Structure

```text
.
|-- client/                     # React + Vite + Tailwind CSS frontend
|   |-- index.html
|   |-- package.json
|   |-- package-lock.json
|   |-- vercel.json             # SPA fallback rewrite for Vercel
|   |-- vite.config.js
|   |-- .env.example
|   `-- src/
|       |-- App.jsx
|       |-- main.jsx
|       |-- index.css
|       |-- api/                # Axios client and domain API wrappers
|       |-- components/         # AppShell, ai/, dashboard/, kanban/, ui/, modals, badges
|       |-- constants/          # Role, project, task, and stage enums/labels
|       |-- context/            # AuthContext
|       |-- hooks/              # useDebouncedValue
|       |-- pages/              # Route views (Dashboard, Projects, Tasks, Board, Team, Admin, etc.)
|       |-- test/               # Client test specs
|       `-- utils/              # relativeTime helpers
|-- server/                     # Node.js + Express + Mongoose backend
|   |-- package.json
|   |-- package-lock.json
|   |-- .env.example
|   |-- scripts/
|   |   `-- seedAdmin.js        # Idempotent admin seed / --admin-only password reset script
|   |-- tests/
|   |   |-- aiPlanner.test.js   # Mock, live-stub, and rate-limiter unit tests
|   |   |-- seedAdmin.test.js   # Admin seed and --admin-only safety tests
|   |   `-- setup.js            # Test environment bootstrap
|   `-- src/
|       |-- app.js              # Express app setup and middleware mounting
|       |-- server.js           # HTTP server bootstrap and graceful shutdown
|       |-- config/             # env.js, db.js, anthropic.js
|       |-- constants/          # enums.js, planSchema.js, productionTemplates.js
|       |-- controllers/        # Auth, AI Planner, Project, Team, Task, Comment, Dashboard, Notification
|       |-- middleware/         # auth, projectAuth, aiPlannerRateLimiter, errorHandler, requestLogger, validateObjectId
|       |-- models/             # User, Project, Task, Comment, Activity, Notification
|       |-- routes/             # Express route modules
|       |-- services/           # activityService, notificationService, aiPlannerService, aiPlannerLive
|       `-- utils/              # ApiError, token, sanitizeUser, validators
|-- docs/
|   |-- API.md                                   # Human-readable REST API reference
|   |-- openapi.yaml                             # OpenAPI 3.0.3 specification
|   |-- ADMIN_PLAYWRIGHT_TEST_REPORT.md          # ADMIN role E2E report
|   |-- ADMIN_CROSS_ROLE_TEST_REPORT.md          # ADMIN 3-role synchronization report
|   |-- PROJECT_MANAGER_PLAYWRIGHT_TEST_REPORT.md # PROJECT_MANAGER E2E report
|   |-- PROJECT_MANAGER_CROSS_ROLE_TEST_REPORT.md # PROJECT_MANAGER 3-role sync report
|   |-- TEAM_MEMBER_PLAYWRIGHT_TEST_REPORT.md    # TEAM_MEMBER E2E report
|   `-- TEAM_MEMBER_CROSS_ROLE_TEST_REPORT.md    # TEAM_MEMBER 3-role sync report
|-- render.yaml                 # Render backend deployment Blueprint
|-- PROJECT_STATUS.md           # Phase tracking and QA notes
`-- package.json                # Root convenience scripts
```

## 7. Database Models

- **`User`:** `name`, `email` (unique, lowercase), `password` (bcrypt cost 12, `select: false`), `globalRole`, `avatar`, `isActive`
- **`Project`:** `title`, `description`, `coverImage`, `category`, `owner`, `members` (`{ user, role, joinedAt }`), `startDate`, `deadline`, `status`, `templateKey`
- **`Task`:** `title`, `description`, `project`, `assignedUsers[]`, `createdBy`, `priority`, `status`, `stage`, `startDate`, `dueDate`, `tags[]`
- **`Comment`:** `task`, `author`, `content`
- **`Activity`:** `project`, `actor`, `action`, `entityType`, `entityId`, `previousValue`, `newValue`, `details`
- **`Notification`:** `recipient`, `type`, `message`, `relatedProject`, `relatedTask`, `isRead`

All models include `timestamps: true`, validation, references, and indexes.

## 8. Environment Configuration

Never commit `.env` files. Copy each `.env.example` template and fill in values locally or in your host's secret manager.

**`server/.env`** (from `server/.env.example`):

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/taskflow?retryWrites=true&w=majority&appName=TaskFlow
CLIENT_URL=http://localhost:5173
JWT_SECRET=<replace-with-a-64-char-random-hex-secret>
JWT_EXPIRES_IN=7d
COOKIE_NAME=taskflow_token
COOKIE_SAME_SITE=lax
AI_PLANNER_MODE=mock
AI_PLANNER_TIMEOUT_MS=20000
ANTHROPIC_API_KEY=
ANTHROPIC_MODEL=claude-sonnet-5-6
```

**`client/.env`** (from `client/.env.example`):

```env
# Use /api locally (uses Vite dev proxy); use full API URL in cross-origin production
VITE_API_BASE_URL=/api
```

## 9. Creating an Admin Account

Set `ADMIN_SEED_EMAIL` and `ADMIN_SEED_PASSWORD` in `server/.env` for local setup, or pass them as temporary environment variables for a one-off run. Optionally set `ADMIN_SEED_NAME` and `ADMIN_SEED_RESET_PASSWORD=true`.

```bash
cd server
npm run seed:admin
```

To safely reset the password of an **existing `ADMIN` account only** (refuses to create or promote non-`ADMIN` accounts and leaves `globalRole` and `isActive` unchanged):

```bash
cd server
node scripts/seedAdmin.js --admin-only
```

Use placeholder emails such as `example@example.com` in documentation. Never store real passwords in the repository. The seed script is idempotent and only resets an existing password when `ADMIN_SEED_RESET_PASSWORD` is exactly `true`. It requires MongoDB connectivity, so run it from a machine that can reach MongoDB Atlas.

## 10. Installation & Local Development Commands

Install dependencies for both apps from the repository root:

```bash
npm run install:all
```

Root scripts (`package.json`):

- `npm run dev:server` - Start the Express backend with `node --watch` (`http://localhost:5000`)
- `npm run dev:client` - Start the Vite frontend (`http://localhost:5173`, proxies `/api` to `:5000`)
- `npm run start:server` - Start the backend in standard mode
- `npm run build:client` - Build the production frontend bundle (`client/dist`)
- `npm run preview:client` - Preview the production frontend build

Workspace-specific scripts:

- `npm --prefix server run test` - Run server unit tests with Vitest (e.g., `npx --prefix server vitest run tests/aiPlanner.test.js`)
- `npm --prefix server run seed:admin` - Run the idempotent admin seed script
- `npm --prefix client run build` - Build the frontend (`vite build`)
- `npm --prefix client run dev` - Run Vite dev server
- `npm --prefix client run preview` - Preview Vite production build

Note: `server/tests/seedAdmin.test.js` additionally requires `supertest` and `mongodb-memory-server` (or `MONGODB_URI_TEST` / `MONGODB_TEST_URI` targeting a disposable test database), which are not declared in `server/package.json` on `main`.

## 11. API Documentation & Live Playwright Test Reports

### API Reference
- Markdown reference: [`docs/API.md`](./docs/API.md)
- OpenAPI 3.0.3 specification: [`docs/openapi.yaml`](./docs/openapi.yaml)
- Health endpoint: `GET https://taskflow-api-42uf.onrender.com/api/health`

### Live Playwright E2E & Cross-Role Verification Reports
- [`docs/ADMIN_PLAYWRIGHT_TEST_REPORT.md`](./docs/ADMIN_PLAYWRIGHT_TEST_REPORT.md) - `ADMIN` feature, security, and responsive audit
- [`docs/ADMIN_CROSS_ROLE_TEST_REPORT.md`](./docs/ADMIN_CROSS_ROLE_TEST_REPORT.md) - `ADMIN` 3-role synchronization matrix
- [`docs/PROJECT_MANAGER_PLAYWRIGHT_TEST_REPORT.md`](./docs/PROJECT_MANAGER_PLAYWRIGHT_TEST_REPORT.md) - `PROJECT_MANAGER` feature, navigation, and responsive audit
- [`docs/PROJECT_MANAGER_CROSS_ROLE_TEST_REPORT.md`](./docs/PROJECT_MANAGER_CROSS_ROLE_TEST_REPORT.md) - `PROJECT_MANAGER` 3-role synchronization matrix
- [`docs/TEAM_MEMBER_PLAYWRIGHT_TEST_REPORT.md`](./docs/TEAM_MEMBER_PLAYWRIGHT_TEST_REPORT.md) - `TEAM_MEMBER` feature, security, and responsive audit
- [`docs/TEAM_MEMBER_CROSS_ROLE_TEST_REPORT.md`](./docs/TEAM_MEMBER_CROSS_ROLE_TEST_REPORT.md) - `TEAM_MEMBER` 3-role synchronization matrix

## 12. Deployment Instructions

### Backend (Render)
1. Push the repository to GitHub (confirm `.env` files are ignored by `.gitignore`).
2. In Render, create a Web Service (or use [`render.yaml`](./render.yaml)):
   - Root Directory: `server`
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Health Check Path: `/api/health`
3. Configure environment variables in Render:
   - `NODE_ENV=production`
   - `MONGODB_URI=<your MongoDB Atlas URI targeting /taskflow>`
   - `JWT_SECRET=<strong random secret>`
   - `JWT_EXPIRES_IN=7d`
   - `COOKIE_NAME=taskflow_token`
   - `COOKIE_SAME_SITE=none` *(required for cross-origin Vercel -> Render `HttpOnly` cookies over HTTPS)*
   - `CLIENT_URL=https://taskflow-inky-rho.vercel.app`
4. Confirm `https://taskflow-api-42uf.onrender.com/api/health` returns `"database": "connected"`.

### Frontend (Vercel)
1. Import the repository in Vercel with Root Directory: `client` (framework preset: **Vite**).
2. `client/vercel.json` handles SPA route rewrites automatically.
3. Set environment variable:
   - `VITE_API_BASE_URL=https://taskflow-api-42uf.onrender.com/api`
4. Deploy and confirm login cookie persistence, projects, tasks, Kanban updates, and analytics on https://taskflow-inky-rho.vercel.app.

## 13. Future Improvements (Not Deployed on `main`)

The following enhancements are planned or exist only outside the deployed `main` branch and are **not** active on the live site:

- Full user-management CRUD inside the `ADMIN` console (`/admin`, `/api/admin/users`).
- Profile editing and in-app password-change endpoints (`/api/auth/profile`, `/api/auth/change-password`).
- Persistent project invitation workflow with expiry/accept/reject/cancel (`/api/invitations`).
- Categorized global search across projects, tasks, and members (`/api/search`).
- Private task file attachments backed by Cloudinary storage.
- Real-time updates via Socket.IO for live Kanban, comments, and notifications.
- Route-level `React.lazy` code-splitting and automated GitHub Actions CI workflow.
- Live Anthropic API verification for the AI Project Planner (requires configured server-side credentials).
