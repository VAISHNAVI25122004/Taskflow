# TaskFlow REST API Documentation

Base URL (local): `http://localhost:5000/api`  
Production OpenAPI 3.0 spec: [`docs/openapi.yaml`](./openapi.yaml)

## Authentication & Error Format

- **Authentication:** Most endpoints require a valid JWT delivered via:
  - `HttpOnly` cookie (`taskflow_token`, default — set automatically by `/auth/register` and `/auth/login`), **or**
  - `Authorization: Bearer <token>` header.
- **Rate limiting:** Public registration and login allow 10 requests per IP per 15-minute window; excess requests return `429` with a retry message.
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

### `PATCH /api/auth/profile`
- **Auth:** Required; updates only the signed-in user's name and avatar URL.
- **Body:** `{ "name": "Asha Rao", "avatar": "https://example.com/avatar.png" }` (either field may be omitted).
- **Response `200`:** `{ "success": true, "user": { ...sanitized user fields } }`.
- **Errors:** `400` invalid input, `403` attempts to update email, role, or status.

### `POST /api/auth/change-password`
- **Auth:** Required.
- **Body:** `{ "currentPassword": "...", "newPassword": "...", "confirmNewPassword": "..." }`.
- **Validation:** New password must be 10–128 characters and contain uppercase, lowercase, and a number; current password is verified before bcrypt hashing.
- **Response `200`:** Success message and sanitized user object; password hashes are never returned.
- **Errors:** `400` validation/confirmation failure, including an incorrect current password; `401` missing, expired, or invalid authentication session.

## Administrator User Management (`/api/admin`)

All endpoints require an authenticated `ADMIN`; backend role enforcement is applied to the entire route group.

### `GET /api/admin/users`
- **Query Params:** `q` (name/email), `role` (`ADMIN` | `PROJECT_MANAGER` | `TEAM_MEMBER`), `status` (`active` | `inactive`), `page` (1+), `limit` (1–100).
- **Response `200`:** `{ "success": true, "users": [...sanitized users], "pagination": { "page", "limit", "total", "totalPages" }, "stats": { "total", "active", "inactive", "admins", "projectManagers", "teamMembers" } }`.

### `GET /api/admin/users/:userId`
- **Response `200`:** Sanitized user details plus project memberships and assigned tasks.
- **Errors:** `400` invalid ID, `404` user not found.

### `PATCH /api/admin/users/:userId/role`
- **Body:** `{ "role": "ADMIN" | "PROJECT_MANAGER" | "TEAM_MEMBER" }`.
- **Response `200`:** Updated sanitized user.
- **Restrictions:** Admins cannot change their own global role. The last active admin cannot be demoted. Mutations are serialized transactionally.
- **Errors:** `400` invalid role, `403` self-role change, `404` user not found, `409` last active administrator.

### `PATCH /api/admin/users/:userId/status`
- **Body:** `{ "isActive": true | false }`.
- **Response `200`:** Updated sanitized user.
- **Restrictions:** The last active admin cannot be deactivated; an administrator cannot deactivate their own account.
- **Errors:** `400` invalid status, `403` self-deactivation, `404` user not found, `409` last active administrator.

Initial administrator setup is environment-based: use `npm --prefix server run seed:admin` with `ADMIN_SEED_EMAIL` and `ADMIN_SEED_PASSWORD` (idempotent; resets password only when `ADMIN_SEED_RESET_PASSWORD=true`), or run `node server/src/scripts/bootstrapAdmin.js` with `ADMIN_BOOTSTRAP_EMAIL` and `ADMIN_BOOTSTRAP_PASSWORD` (refuses to create/promote when an active admin already exists).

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
- **Compatibility:** This legacy endpoint still adds membership immediately for existing clients. New UI flows use invitations below.
- **Body:** `{ "userId": "..." }` or `{ "email": "user@example.com" }`, optional `"role": "TEAM_MEMBER" | "PROJECT_MANAGER"`.
- **Side Effects:** Records `MEMBER_ADDED` activity and creates `PROJECT_INVITE` notification.
- **Errors:** `400` invalid/deactivated user, `404` not found, `409` already member.

### `PATCH /api/projects/:projectId/members/:userId`
- **Auth:** Project-level `PROJECT_MANAGER`, owner, or `ADMIN`.
- **Body:** `{ "role": "PROJECT_MANAGER" | "TEAM_MEMBER" }` (`400` if targeting project owner).

### `DELETE /api/projects/:projectId/members/:userId`
- **Auth:** Project-level `PROJECT_MANAGER`, owner, or `ADMIN`.
- **Behavior:** Removes member and automatically pulls them from `Task.assignedUsers` in that project (`400` if targeting owner).

### `POST /api/projects/:projectId/ai/plan`
- **Auth:** Project-level `PROJECT_MANAGER`, owner, or `ADMIN`.
- **Body:** `{ "goal": "Launch a three-stage campaign" }` (3–300 characters).
- **Mock behavior:** `AI_PLANNER_MODE=mock` returns a deterministic draft with eight tasks across the production stages. The endpoint validates the service output but does not create tasks.
- **Response `200`:** `{ "success": true, "plan": { "goal": "...", "tasks": [{ "title", "description", "stage", "priority", "dueDate", "assigneeIds" }] } }`.
- **Errors:** `400` invalid goal, `422` generated plan failed validation, `403` insufficient project permission.

### `GET /api/projects/:projectId/invitations`
- **Auth:** Project-level `PROJECT_MANAGER`, owner, or `ADMIN`.
- **Response `200`:** Invitations with status, invited user, assigned role, created/updated dates, and expiry date. Status is `PENDING`, `ACCEPTED`, `REJECTED`, `CANCELLED`, or `EXPIRED`; expired pending invitations are marked `EXPIRED` when read.

### `POST /api/projects/:projectId/invitations`
- **Auth:** Project-level `PROJECT_MANAGER`, owner, or `ADMIN`.
- **Body:** `{ "userId": "...", "role": "TEAM_MEMBER" }` or `{ "email": "registered@example.com", "role": "PROJECT_MANAGER" }`.
- **Behavior:** Creates a `PENDING` invitation that expires after 7 days and sends a `PROJECT_INVITE` notification. Project membership is not changed until acceptance.
- **Errors:** `400` invalid role/inactive user, `404` user not found, `409` existing member or pending invitation.

### `DELETE /api/projects/:projectId/invitations/:invitationId`
- **Auth:** Project-level `PROJECT_MANAGER`, owner, or `ADMIN`.
- **Behavior:** Changes a pending invitation to `CANCELLED`; other statuses cannot be cancelled.

### `GET /api/invitations`
- **Auth:** Required; returns only invitations addressed to the signed-in user.

### `PATCH /api/invitations/:invitationId/accept`
- **Auth:** Required; only the invited user may accept.
- **Behavior:** Transactionally changes status to `ACCEPTED` and inserts one embedded `Project.members` entry using the invited role. Existing memberships are not duplicated.

### `PATCH /api/invitations/:invitationId/reject`
- **Auth:** Required; only the invited user may reject a pending invitation.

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

### Task Attachments

All attachment routes require access to the parent task’s project. Binary files are stored in authenticated Cloudinary storage; MongoDB stores metadata only.

- **`GET /api/tasks/:id/attachments`** — Returns attachment metadata and the caller’s upload permission.
- **`POST /api/tasks/:id/attachments`** — Multipart form field `file`; JPEG, PNG, WebP, GIF, or PDF only; maximum 10 MB per file and 20 attachments per task. Upload permission is limited to project managers/owners/admins, task assignees, or the task creator. File signatures are checked server-side.
- **`GET /api/tasks/:id/attachments/:attachmentId/download`** — Returns a signed authenticated Cloudinary URL valid for five minutes. `?inline=true` is used for image previews.
- **`DELETE /api/tasks/:id/attachments/:attachmentId`** — Managers/owners/admins or the uploading user may remove the file; Cloudinary deletion completes before metadata is removed.

Configure `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` in the server secret manager to enable storage. No credentials are committed. Uploads return `503` until these values are configured.

## Unified Search (`GET /api/search`)

- **Auth:** Required.
- **Query:** `q` (1–100 characters).
- **Response:** Categorized `projects`, `tasks`, and `members` arrays (up to six per category). Task matching includes title and description; project matching uses title; people matching uses name and email.
- **Authorization:** Project/task search runs only over projects visible to the requester; team member visibility follows the existing team directory scope. Inactive users are excluded.

## Real-Time Events (Socket.IO)

The Socket.IO transport shares the Express HTTP server and authenticates each connection from the existing HttpOnly JWT cookie or a Bearer token. Project room subscriptions use `project:join` / `project:leave` with `{ projectId }`; the server validates current project membership before joining. Untrusted Origin headers and invalid/expired sessions are rejected.

Events are emitted only after the REST mutation succeeds: `project:taskStatusUpdated`, `project:commentCreated`, `project:commentUpdated`, `project:commentDeleted`, `project:activityChanged`, and user-room `notification:new`. REST remains the source of truth; clients reconnect and rejoin authorized rooms.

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
