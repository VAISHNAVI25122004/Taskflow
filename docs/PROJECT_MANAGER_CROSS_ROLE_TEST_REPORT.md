# TaskFlow — Project Manager Three-Role Cross-Role Synchronization Report

Date: 2026-12-31  
Frontend: https://taskflow-inky-rho.vercel.app  
Backend: https://taskflow-api-42uf.onrender.com (`origin/main @ 6392a51`)  
Test Suite: `C:\Users\LENOVO\Desktop\taskflow-e2e\tests\pm-cross-role.spec.js`  
Disposable Test Project: `6b3607db833d3432986729d0` (`E2E_PM_PROJECT_*`, deleted in `afterAll`; verified **`TOTAL_PM_PROJECTS=1`, `LEFTOVER_E2E_PROJECTS=0`**)

---

## Three-Role Synchronization Matrix (`PROJECT_MANAGER` ↔ `ADMIN` ↔ `TEAM_MEMBER`)

| Workflow | Action | Acting Role | Entity | PM View | ADMIN View | TEAM_MEMBER View | API / Persistence | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Workflow A** (`PM-SYNC-A`) | Bad title/dates `400`; create project; verify ADMIN `200` & outsider MEMBER `403`; add MEMBER; dup add rejected | PM | Project `6b3607db833d3432986729d0` | **PASS** — `<h1>` visible | **PASS** — visible immediately (`200`), `<h1>` matches | **PASS** — `403` before add, `200` & `<h1>` after add | `400`, `400`, `201`, `200`, `403`, `201`, `400/409` | **PASS** |
| **Workflow B** (`PM-SYNC-B`) | Update title, description, deadline (`2027-02-15`) | PM | Project | **PASS** | **PASS** — new `<h1>`, desc, deadline after reload | **PASS** — new `<h1>`, desc, deadline after reload | `PUT 200`, `GET 200` ×2 | **PASS** |
| **Workflow C** (`PM-SYNC-C`) | Blank title & non-member assignee `400`; create & assign task to MEMBER (`HIGH`) & PM (`LOW`) | PM | 2 Tasks | **PASS** — exact fields | **PASS** — exact fields + UI `<h1>` | **PASS** — exact fields + UI `<h1>` | `400`, `400`, `201`, `201`, `GET 200` ×3 | **PASS** |
| **Workflow D** (`PM-SYNC-D`) | Edit title, description, priority (`URGENT`), dueDate (`2027-01-28`), status (`IN_PROGRESS`) | PM | MEMBER Task | **PASS** | **PASS** — updated `<h1>` & fields | **PASS** — updated `<h1>` & fields | `PUT 200`, `GET 200` ×2 | **PASS** |
| **Workflow E** (`PM-SYNC-E`) | MEMBER sets `IN_REVIEW`; restricted priority/delete `403`; PM sets own task `DONE`; verify Kanban | MEMBER & PM | 2 Tasks | **PASS** — Kanban reload shows `IN_REVIEW` | **PASS** — Kanban reload shows `IN_REVIEW` & `DONE` | **PASS** — status `200`, priority/delete `403` | `200`, `403`, `403`, `200`, `GET 200` ×2 | **PASS** |
| **Workflow F** (`PM-SYNC-F`) | Blank comment `400`; all 3 post; cross-role non-author edit/delete `403`; PM edits & deletes own | All 3 | 3 Comments | **PASS** — cannot edit MEMBER/delete ADMIN; own edit/delete ok | **PASS** — sees 3, sees PM edit | **PASS** — sees 3, count drops to `2` after PM delete | `400`, `201` ×3, `403` ×3, `200` ×2 | **PASS** |
| **Workflow G** (`PM-SYNC-G`) | Verify project activity timeline | PM | Project Activity | **PASS** — **11 distinct actions** | Covered in ADMIN report | — | `GET /projects/:id/activity` `200` | **PASS** |
| **Workflow H** (`PM-SYNC-G`) | Verify MEMBER notification delivery & mark-read persistence | MEMBER | Notifications | — | — | **PASS** — received project notification; `isRead: true` persisted | `GET 200`, `PATCH /read 200`, `GET 200` | **PASS** |
| **Workflow I** (`PM-SYNC-H`) | Generate mock AI plan (`source: mock`); block MEMBER (`403`) | PM & MEMBER | Draft Plan | **PASS** — `tasks=8 withDueDate=8` | Covered in ADMIN report | **PASS** — `403` rejected | `POST 200`, `POST 403` | **PASS** |
| **Workflow J** (`PM-SYNC-I`) | Search match (`1`), no-result (`0`), delete disposable PM task | PM | PM Task | **PASS** (`404` after delete) | **PASS** (`404` after delete) | **PASS** (`404` after delete) | `GET 200`, `GET 200`, `DELETE 200`, `GET 404` ×3 | **PASS** |

---

## All 11 Activity Actions Observed (`PM-SYNC-G`)
```text
PROJECT_CREATED
MEMBER_ADDED
PROJECT_UPDATED
TASK_CREATED
TASK_STATUS_CHANGED
TASK_COMPLETED
TASK_UPDATED
TASK_PRIORITY_CHANGED
COMMENT_ADDED
COMMENT_UPDATED
COMMENT_DELETED
```

## Cleanup Verification
- `afterAll` deleted disposable project `6b3607db833d3432986729d0` (cascading tasks, comments, activity, and related notifications).
- Post-run check confirmed **`TOTAL_PM_PROJECTS=1`, `LEFTOVER_E2E_PROJECTS=0`** — only the pre-existing `6b35c7b3adcba0a6959c4161 | Planner Test` project remains.
- Evidence screenshots: `C:\Users\LENOVO\Desktop\taskflow-e2e\pm-sync-project.png` and `C:\Users\LENOVO\Desktop\taskflow-e2e\pm-sync-kanban.png`.

## Undeployed / Not Verified Cross-Role Workflows
- Project Invitations accept/reject/cancel lifecycle (`/api/invitations` → `404` on Render).
- Global Search across roles (`/api/search` → `404` on Render).
- Live Socket.IO push delivery (not mounted on `origin/main`).
- Task file attachments cross-role upload/download (not mounted on `origin/main`).
