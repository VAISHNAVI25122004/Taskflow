# TaskFlow REST API Documentation

Base URL (local): `http://localhost:5000/api`  
Production OpenAPI 3.0 spec: [`docs/openapi.yaml`](./openapi.yaml)

## Authentication & Error Format

- **Authentication:** Most endpoints require a valid JWT delivered via:
  - `HttpOnly` cookie (`taskflow_token`, default — set automatically by `/auth/register` and `/auth/login`), **or**
  - `Authorization: Bearer <token>` header.
- **Role Levels:**
  - Global roles (`User.globalRole`): `ADMIN`, `PROJECT_MANAGER`, `TEAM_MEMBER`.
  - Project-level roles (`Project.members[].role`): `PROJECT_MANAGER`, `TEAM_MEMBER` (project owner always holds manager permissions inside their project; global `ADMIN` has application-level oversight).
- **Standard Error Response:**
  ```json
  {
    "success": false,
    "message": "Human-readable error description",
    "details": [{ "field": "email", "message": "Please provide a valid email address" }]
  }
  ```
  *(In development, `stack` is included. In production, stack traces and internal 500 error details are hidden.)*

---

## Health

### `GET /api/health`
- **Auth:** Public
- **Response `200`:**
  ```json
  {
    "status": "ok",
    "service": "taskflow-server",
    "database": "connected",
    "timestamp": "2026-12-30T05:45:00.000Z"
  }
  ```

---

## Authentication (`/api/auth`)

### `POST /api/auth/register`
- **Auth:** Public (blocks self-assigning `ADMIN` or `PROJECT_MANAGER` with `403`).
- **Body:** `{ "name": "Asha Rao", "email": "asha@example.com", "password": "Password123" }`
  - `name`: 2–100 chars
  - `email`: valid unique email
  - `password`: 8–128 chars, at least one letter and one number
- **Response `201`:** Sets `HttpOnly` cookie and returns `{ "success": true, "user": { "id", "name", "email", "globalRole": "TEAM_MEMBER", "avatar", "isActive", "createdAt", "updatedAt" } }`.
- **Errors:** `400` validation failed, `403` elevated role attempt, `409` duplicate email.

### `POST /api/auth/login`
- **Auth:** Public
- **Body:** `{ "email": "asha@example.com", "password": "Password123" }`
- **Response `200`:** Sets `HttpOnly` cookie and returns `{ "success": true, "user": { ... } }`.
- **Errors:** `400` validation failed, `401` invalid credentials, `403` deactivated account.

### `POST /api/auth/logout`
- **Auth:** Public
- **Response `200`:** Clears auth cookie and returns `{ "success": true, "message": "Logged out successfully." }`.

### `GET /api/auth/me`
- **Auth:** Required (`authenticate`)
- **Response `200`:** `{ "success": true, "user": { ... } }`.
- **Errors:** `401` missing/invalid/expired token, `403` deactivated account.

---

## Projects & Creative Templates (`/api/projects`)

All routes require authentication.

### `GET /api/projects`
- **Auth:** Any authenticated user (scoped to owned/member projects unless `ADMIN`).
- **Query Params:**
  - `q` (search title/description)
  - `category`: `FILM_PRODUCTION`, `VIDEO_EDITING`, `MARKETING_CAMPAIGN`, `CONTENT_CREATION`, `OTT_CONTENT_LAUNCH`, `GENERAL_BUSINESS`
  - `status`: `PLANNING`, `ACTIVE`, `ON_HOLD`, `COMPLETED`, `ARCHIVED`
  - `sort`: `newest` | `oldest` | `deadline` | `title`
- **Response `200`:** `{ "success": true, "count": N, "projects": [{ ..., "taskStats", "progress", "permissions" }] }`.

### `GET /api/projects/templates`
- **Auth:** Any authenticated user
- **Response `200`:** `{ "success": true, "stages": [...], "templates": [...] }` (4 production stages and 4 ready-made templates).

### `POST /api/projects`
- **Auth:** Global `ADMIN` or `PROJECT_MANAGER` (`403` for `TEAM_MEMBER`).
- **Body:**
  ```json
  {
    "title": "Sunset Documentary",
    "description": "Feature film production",
    "category": "FILM_PRODUCTION",
    "status": "ACTIVE",
    "startDate": "2027-01-01",
    "deadline": "2027-04-01",
    "coverImage": "https://example.com/cover.jpg",
    "templateKey": "FILM_PRODUCTION_WORKFLOW",
    "stageTasks": [
      { "title": "Script preparation", "stage": "PRE_PRODUCTION", "priority": "HIGH" }
    ]
  }
  ```
- **Response `201`:** `{ "success": true, "project": { ... }, "seededTasksCount": N }`.
- **Errors:** `400` validation/invalid template/date error, `403` forbidden.

### `GET /api/projects/:projectId`
- **Auth:** Project member, owner, or `ADMIN`.
- **Response `200`:** `{ "success": true, "project": { ..., "stageProgress": [...] }, "recentActivity": [...] }`.
- **Errors:** `400` invalid ID, `403` not a member, `404` not found.

### `PUT /api/projects/:projectId`
- **Auth:** Project-level `PROJECT_MANAGER`, owner, or `ADMIN`.
- **Body:** Partial/full project fields (`title`, `description`, `category`, `status`, `startDate`, `deadline`, `coverImage`).
- **Response `200`:** `{ "success": true, "project": { ... } }`.

### `PATCH /api/projects/:projectId/status`
- **Auth:** Project-level `PROJECT_MANAGER`, owner, or `ADMIN`.
- **Body:** `{ "status": "ACTIVE" }`
- **Response `200`:** `{ "success": true, "project": { ... } }`.

### `DELETE /api/projects/:projectId`
- **Auth:** Project **owner** or global `ADMIN` only.
- **Response `200`:** Cascades deletion to related tasks, comments, activities, and notifications.

### `GET /api/projects/:projectId/activity`
- **Auth:** Project member, owner, or `ADMIN`.
- **Query Params:** `entityType` (`PROJECT`|`TASK`|`COMMENT`|`MEMBER`), `action`, `page` (≥1), `limit` (1–100).
- **Response `200`:** `{ "success": true, "activities": [{ "id", "action", "entityType", "entityId", "previousValue", "newValue", "summary", "actor", "timestamp" }], "pagination": { ... } }`.

### `POST /api/projects/:projectId/members`
- **Auth:** Project-level `PROJECT_MANAGER`, owner, or `ADMIN`.
- **Body:** `{ "userId": "..." }` or `{ "email": "user@example.com" }`, optional `"role": "TEAM_MEMBER" | "PROJECT_MANAGER"`.
- **Side Effects:** Records `MEMBER_ADDED` activity and creates `PROJECT_INVITE` notification.
- **Errors:** `400` invalid/deactivated user, `404` not found, `409` already member.

### `PATCH /api/projects/:projectId/members/:userId`
- **Auth:** Project-level `PROJECT_MANAGER`, owner, or `ADMIN`.
- **Body:** `{ "role": "PROJECT_MANAGER" | "TEAM_MEMBER" }` (`400` if targeting project owner).

### `DELETE /api/projects/:projectId/members/:userId`
- **Auth:** Project-level `PROJECT_MANAGER`, owner, or `ADMIN`.
- **Behavior:** Removes member and automatically pulls them from `Task.assignedUsers` in that project (`400` if targeting owner).

---

## Team Directory (`/api/team`)

### `GET /api/team`
- **Auth:** Any authenticated user (`TEAM_MEMBER` sees self + colleagues sharing an authorized project).
- **Query Params:** `q` (name/email), `role`, `includeInactive` (admin only).
- **Response `200`:** `{ "success": true, "count": N, "members": [{ ..., "stats": { "totalTasks", "todoTasks", "inProgressTasks", "inReviewTasks", "completedTasks", "overdueTasks", "activeTasks", "completionRate", "activeProjectsCount" } }] }`.

### `GET /api/team/:userId`
- **Auth:** Self, `ADMIN`, `PROJECT_MANAGER`, or colleague sharing a project (`403` otherwise).
- **Response `200`:** Member profile with workload stats and visible project memberships.

---

## Tasks (`/api/tasks`)

### `GET /api/tasks`
- **Auth:** Any authenticated user (scoped to authorized projects).
- **Query Params:**
  - `q` (title/description/tags, ReDoS-escaped regex)
  - `project`, `assignee`, `tag`
  - `status`: `TODO` | `IN_PROGRESS` | `IN_REVIEW` | `DONE`
  - `priority`: `LOW` | `MEDIUM` | `HIGH` | `URGENT`
  - `stage`: `PRE_PRODUCTION` | `PRODUCTION` | `POST_PRODUCTION` | `DISTRIBUTION`
  - `dueDate` (ISO date, matches UTC day)
  - `overdue`: `true` | `false`
  - `pending`: `true` | `false` (tasks not marked `DONE`)
  - `sort`: `newest` | `oldest` | `deadline` | `priority` | `priority_asc`
  - `page` (≥1), `limit` (1–100)
- **Response `200`:** `{ "success": true, "tasks": [...], "pagination": { "page", "limit", "total", "totalPages" } }`.

### `POST /api/tasks`
- **Auth:** Project-level `PROJECT_MANAGER`, owner, or `ADMIN`.
- **Rules:** Project must exist; all `assignedUsers` must be active members of that project; `dueDate >= startDate`.
- **Side Effects:** Records `TASK_CREATED` activity and notifies newly assigned users (`TASK_ASSIGNED`).

### `GET /api/tasks/:id`
- **Auth:** Parent project member, owner, or `ADMIN`.

### `PUT /api/tasks/:id`
- **Auth:**
  - Project-level `PROJECT_MANAGER` / owner / `ADMIN`: all fields.
  - Assigned `TEAM_MEMBER` or task creator: `description`, `status`, `tags` only (`403` for `title`, `priority`, `stage`, `assignedUsers`, `startDate`, `dueDate`).
- **Side Effects:** Records `TASK_ASSIGNED`, `TASK_PRIORITY_CHANGED`, `TASK_STATUS_CHANGED` / `TASK_COMPLETED`, `TASK_UPDATED`; notifies newly added assignees.

### `PATCH /api/tasks/:id/status`
- **Auth:** Project-level `PROJECT_MANAGER`, owner, `ADMIN`, assigned `TEAM_MEMBER`, or creator.
- **Body:** `{ "status": "TODO" | "IN_PROGRESS" | "IN_REVIEW" | "DONE" }`
- **Side Effects:** Records `TASK_STATUS_CHANGED` (or `TASK_COMPLETED` when moved to `DONE`).

### `DELETE /api/tasks/:id`
- **Auth:** Project-level `PROJECT_MANAGER`, owner, or `ADMIN`.
- **Behavior:** Deletes task + cascades comments & related notifications; records `TASK_DELETED`.

---

## Comments (`/api/tasks/:taskId/comments` & `/api/comments/:id`)

### `GET /api/tasks/:taskId/comments`
- **Auth:** Parent project member, owner, or `ADMIN`.

### `POST /api/tasks/:taskId/comments`
- **Auth:** Parent project member, owner, or `ADMIN`.
- **Body:** `{ "content": "1..2000 chars" }`
- **Side Effects:** Records `COMMENT_ADDED` activity and notifies assigned users & task creator (excluding author).

### `PUT /api/comments/:id`
- **Auth:** Comment author **only** (`403` for others including PMs).

### `DELETE /api/comments/:id`
- **Auth:** Comment author or global `ADMIN` (`403` for others).

---

## Dashboard Analytics (`/api/dashboard`)

All routes require authentication and scope strictly to authorized projects.

- **`GET /api/dashboard/stats`** — Returns `summary` (`totalProjects`, `activeProjects`, `totalTasks`, `completedTasks`, `pendingTasks`, `overdueTasks`, `completionPercentage`), `taskDistribution`, `priorityDistribution`, `projectProgress`, and `teamProductivity`.
- **`GET /api/dashboard/activities`** — Query: `entityType`, `page`, `limit` (1–50).
- **`GET /api/dashboard/tasks`** — Query: `scope` (`assigned` | `all`) plus all `/api/tasks` filter/sort/pagination params.
- **`GET /api/dashboard/deadlines`** — Query: `days` (1–90, default `14`), `limit` (1–50, default `10`), `includeOverdue` (`true`|`false`).

---

## Notifications (`/api/notifications`)

All routes require authentication and scope strictly to `req.user._id`.

- **`GET /api/notifications`** — Runs deduplicated 24h upcoming/overdue deadline sync for the requester; query: `unreadOnly` (`true`|`false`), `limit` (1–100). Returns `{ unreadCount, notifications }`.
- **`PATCH /api/notifications/:id/read`** — Marks a single notification read (`404` if not owned by requester).
- **`PATCH /api/notifications/read-all`** — Marks all requester notifications read.
- **`DELETE /api/notifications/:id`** — Deletes a notification (`404` if not owned by requester).
