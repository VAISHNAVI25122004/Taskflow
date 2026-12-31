# TaskFlow — True 3-Role Cross-Role Data Synchronization Report

Date: 2026-12-31  
Frontend: https://taskflow-inky-rho.vercel.app  
Backend: https://taskflow-api-42uf.onrender.com (`origin/main @ 6392a51`)  
Test Suites:
- `C:\Users\LENOVO\Desktop\taskflow-e2e\tests\admin-full-3role.spec.js` (true 3-role `ADMIN ↔ PROJECT_MANAGER ↔ TEAM_MEMBER`)
- `C:\Users\LENOVO\Desktop\taskflow-e2e\tests\admin-cross-role.spec.js` (`PM ↔ TEAM_MEMBER`)

Disposable 3-Role Project: `6b35fe2c7f9d79abccc1ae4f` (`E2E_ADMIN_PROJECT_*`, deleted in `afterAll`; verified **`TOTAL_ADMIN_PROJECTS=3`, `LEFTOVER_E2E_PROJECTS=0`**)

---

## 3-Role Synchronization Matrix (`ADMIN` ↔ `PROJECT_MANAGER` ↔ `TEAM_MEMBER`)

| Workflow | Action | Acting Role | Entity | ADMIN View | PROJECT_MANAGER View | TEAM_MEMBER View | API / Persistence | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Workflow A** (`ADM-SYNC-A`) | Validate bad title/dates (`400`); create project; check outsider `403`; add PM & MEMBER; edit title & description | ADMIN | Project `6b35fe2c7f9d79abccc1ae4f` | **PASS** — `<h1>` shows updated title | **PASS** — `403` before add, exact updated `<h1>` & desc after | **PASS** — `403` before add, exact updated `<h1>` & desc after | `400`, `400`, `201`, `403`, `403`, `201`, `201`, `200`, `GET 200` ×3 | **PASS** |
| **Workflow B** (`ADM-SYNC-B`) | Reject blank title & non-member assignee (`400`); create PM task (`HIGH`) & MEMBER task (`MEDIUM`) | ADMIN | 2 Tasks | **PASS** — both visible & matching | **PASS** — both via API; PM task `<h1>` on UI | **PASS** — both via API; MEMBER task `<h1>` on UI | `400`, `400`, `201`, `201`, `GET 200` ×6 | **PASS** |
| **Workflow C & D** (`ADM-SYNC-C-D`) | PM sets PM task `IN_PROGRESS`; MEMBER sets MEMBER task `IN_REVIEW`; check MEMBER `403` on priority/delete | PM & MEMBER | 2 Tasks | **PASS** — sees both statuses via API & Kanban after `page.reload()` | **PASS** — sees MEMBER's `IN_REVIEW` | **PASS** — status `200`; priority/delete `403` | `200`, `200`, `403`, `403`, `GET 200` | **PASS** |
| **Workflow E** (`ADM-SYNC-E`) | ADMIN edits MEMBER task title, priority (`URGENT`), due date (`2027-01-14`) | ADMIN | MEMBER Task | **PASS** | **PASS** — new `<h1>`, `URGENT`, `2027-01-14` | **PASS** — new `<h1>`, `URGENT`, `2027-01-14` | `PUT 200`, `GET 200` ×2 | **PASS** |
| **Workflow F** (`ADM-SYNC-F`) | All 3 post comments; verify cross-role non-author edit `403`; ADMIN edits & deletes own comment | All 3 | 3 Comments | **PASS** — sees 3; cannot edit MEMBER's; edited & deleted own | **PASS** — sees 3; cannot edit ADMIN's; sees ADMIN's edit | **PASS** — sees 3; cannot edit PM's; count drops to `2` after ADMIN delete | `201` ×3, `403` ×3, `200`, `200` | **PASS** |
| **Workflow G** (`ADM-SYNC-G-H`) | Check project activity timeline | ADMIN | Project Activity | **PASS** — **10 distinct actions** recorded | Checked in `SYNC-06` (`9` actions) | — | `GET /projects/:id/activity` `200` | **PASS** |
| **Workflow H** (`ADM-SYNC-G-H`) | Check notifications for PM & MEMBER | PM & MEMBER | Notifications | Isolated | **PASS** — received project notifications | **PASS** — received notifications (+ mark-read tested in `SYNC-06`) | `GET /notifications` `200` ×2 | **PASS** |
| **AI Planner** (`ADM-AI-01`) | Generate mock plan in disposable project | ADMIN | Draft Plan | **PASS** — `source: mock`, **`tasks=8 withDueDate=8`** | Tested in `SYNC-07` (`8/8`) | Blocked (`403` verified earlier) | `POST /projects/:id/ai/plan` `200` | **PASS** |
| **Task Delete** (`ADM-DEL-01`) | ADMIN deletes disposable PM task | ADMIN | PM Task | **PASS** (`404` after delete) | **PASS** (`404` after delete) | **PASS** (`404` after delete) | `DELETE 200`, `GET 404` ×3 | **PASS** |

---

## All 10 Activity Actions Observed (`ADM-SYNC-G-H`)
```text
PROJECT_CREATED
MEMBER_ADDED
PROJECT_UPDATED
TASK_CREATED
TASK_STATUS_CHANGED
TASK_UPDATED
TASK_PRIORITY_CHANGED
COMMENT_ADDED
COMMENT_UPDATED
COMMENT_DELETED
```

## Cleanup Evidence
- `afterAll` deleted `6b35fe2c7f9d79abccc1ae4f` (cascading tasks, comments, activity, and related notifications).
- Post-run live verification: **`TOTAL_ADMIN_PROJECTS=3`, `LEFTOVER_E2E_PROJECTS=0`** (no pre-existing projects modified or deleted).

## Only Remaining Blocked / Undeployed Cross-Role Workflow
- **ADMIN User Management role-change / account-deactivation propagation** (changing a disposable user's `globalRole` or `isActive` from `/admin` and verifying it takes effect in that user's live session) could **not** run because `/api/admin/users` returns **`404`** on live Render (`origin/main @ 6392a51`) and the live `/admin` UI is still the placeholder stub.
