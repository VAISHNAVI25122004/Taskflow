import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Crown,
  Edit3,
  Loader2,
  Trash2,
  UserMinus,
  UserPlus,
} from 'lucide-react';
import {
  addProjectMember,
  deleteProject,
  fetchProjectById,
  removeProjectMember,
  updateProjectMemberRole,
  updateProjectStatus,
} from '../api/projects.js';
import { fetchTeamMembers } from '../api/team.js';
import { getApiErrorMessage } from '../api/axios.js';
import {
  CATEGORY_GRADIENTS,
  PROJECT_CATEGORY_LABELS,
  PROJECT_MEMBER_ROLE_OPTIONS,
  PROJECT_STATUS_BADGE_CLASSES,
  PROJECT_STATUS_LABELS,
  PROJECT_STATUS_OPTIONS,
  formatShortDate,
} from '../constants/projects.js';
import { ROLE_BADGE_CLASSES, ROLE_LABELS, ROLES } from '../constants/roles.js';
import { ProjectActivityTimeline } from '../components/ProjectActivityTimeline.jsx';
import { Spinner } from '../components/Spinner.jsx';

function getInitials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

export function ProjectDetailsPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();

  const [project, setProject] = useState(null);
  const [activityRefreshKey, setActivityRefreshKey] = useState(0);
  const [directory, setDirectory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [imgError, setImgError] = useState(false);

  const [statusUpdating, setStatusUpdating] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [selectedRole, setSelectedRole] = useState(ROLES.TEAM_MEMBER);
  const [addingMember, setAddingMember] = useState(false);
  const [busyMemberId, setBusyMemberId] = useState('');

  const loadProject = useCallback(async () => {
    setError('');
    try {
      const data = await fetchProjectById(projectId);
      setProject(data.project);
      setActivityRefreshKey((key) => key + 1);
      setImgError(false);

      if (data.project?.permissions?.canManageMembers) {
        try {
          const teamData = await fetchTeamMembers();
          setDirectory(teamData.members || []);
        } catch {
          setDirectory([]);
        }
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load project details.'));
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    loadProject();
  }, [loadProject]);

  const availableUsers = useMemo(() => {
    if (!project) return [];
    const existingIds = new Set(project.members.map((m) => m.user.id));
    if (project.owner?.id) existingIds.add(project.owner.id);
    return directory.filter((member) => !existingIds.has(member.id));
  }, [directory, project]);

  const handleStatusChange = async (event) => {
    const nextStatus = event.target.value;
    setStatusUpdating(true);
    setActionError('');
    try {
      const updated = await updateProjectStatus(projectId, nextStatus);
      setProject(updated);
      loadProject();
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Unable to update project status.'));
    } finally {
      setStatusUpdating(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Delete this project and all associated tasks and activity? This cannot be undone.')) {
      return;
    }
    setDeleting(true);
    setActionError('');
    try {
      await deleteProject(projectId);
      navigate('/projects', { replace: true });
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Unable to delete project.'));
      setDeleting(false);
    }
  };

  const handleAddMember = async (event) => {
    event.preventDefault();
    if (!selectedUserId) return;

    setAddingMember(true);
    setActionError('');
    try {
      const updated = await addProjectMember(projectId, {
        userId: selectedUserId,
        role: selectedRole,
      });
      setProject(updated);
      setSelectedUserId('');
      setSelectedRole(ROLES.TEAM_MEMBER);
      loadProject();
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Unable to add member.'));
    } finally {
      setAddingMember(false);
    }
  };

  const handleMemberRoleChange = async (userId, role) => {
    setBusyMemberId(userId);
    setActionError('');
    try {
      const updated = await updateProjectMemberRole(projectId, userId, role);
      setProject(updated);
      loadProject();
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Unable to update member role.'));
    } finally {
      setBusyMemberId('');
    }
  };

  const handleRemoveMember = async (userId, name) => {
    if (!window.confirm(`Remove ${name} from this project?`)) return;

    setBusyMemberId(userId);
    setActionError('');
    try {
      const updated = await removeProjectMember(projectId, userId);
      setProject(updated);
      loadProject();
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Unable to remove member.'));
    } finally {
      setBusyMemberId('');
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <Spinner label="Loading project details..." />
      </div>
    );
  }

  if (error || !project) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-12">
        <section className="rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-sm">
          <AlertCircle className="mx-auto h-10 w-10 text-rose-500" />
          <h1 className="mt-3 text-lg font-semibold text-slate-900">Project Unavailable</h1>
          <p className="mt-2 text-sm text-slate-600">{error || 'Project not found.'}</p>
          <Link
            to="/projects"
            className="mt-5 inline-flex items-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Back to Projects
          </Link>
        </section>
      </main>
    );
  }

  const gradient = CATEGORY_GRADIENTS[project.category] || 'from-slate-600 to-slate-800';
  const { permissions, taskStats } = project;

  return (
    <main className="mx-auto max-w-6xl px-6 py-8">
      <Link
        to="/projects"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Projects
      </Link>

      {actionError && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      <section className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="relative h-48 w-full overflow-hidden sm:h-56">
          {project.coverImage && !imgError ? (
            <img
              src={project.coverImage}
              alt={project.title}
              onError={() => setImgError(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className={`h-full w-full bg-gradient-to-br ${gradient}`} />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/25 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-4 p-6 text-white">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-white/80">
                {PROJECT_CATEGORY_LABELS[project.category] || project.category}
              </p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
                {project.title}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {permissions?.canEdit ? (
                <select
                  value={project.status}
                  onChange={handleStatusChange}
                  disabled={statusUpdating}
                  aria-label="Update project status"
                  className="rounded-lg border border-white/30 bg-white/95 px-3 py-1.5 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-400"
                >
                  {PROJECT_STATUS_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              ) : (
                <span
                  className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-medium ring-1 ring-inset ${
                    PROJECT_STATUS_BADGE_CLASSES[project.status] ||
                    'bg-white/90 text-slate-700 ring-slate-200'
                  }`}
                >
                  {PROJECT_STATUS_LABELS[project.status] || project.status}
                </span>
              )}

              {permissions?.canEdit && (
                <Link
                  to={`/projects/${project.id}/edit`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 transition-colors hover:bg-slate-100"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit
                </Link>
              )}

              {permissions?.canDelete && (
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={deleting}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-rose-700 disabled:opacity-60"
                >
                  {deleting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                  Delete
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="grid gap-6 p-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
              Overview
            </h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">
              {project.description || 'No project description provided yet.'}
            </p>

            <div className="mt-6 rounded-xl bg-slate-50 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">Project Progress</h3>
                <div className="flex items-center gap-3">
                  <Link
                    to={`/board?project=${project.id}`}
                    className="text-xs font-semibold text-violet-600 hover:text-violet-800 hover:underline"
                  >
                    Kanban Board
                  </Link>
                  <Link
                    to={`/tasks?project=${project.id}`}
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 hover:underline"
                  >
                    View Project Tasks →
                  </Link>
                  <span className="text-lg font-semibold text-indigo-700">{project.progress}%</span>
                </div>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                Calculated from actual completed tasks ({taskStats?.completedTasks ?? 0} of{' '}
                {taskStats?.totalTasks ?? 0} done)
              </p>
              <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-indigo-600 transition-all"
                  style={{ width: `${project.progress}%` }}
                />
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-lg bg-white p-3 text-center ring-1 ring-slate-200/70">
                  <p className="text-xl font-semibold text-slate-900">
                    {taskStats?.todoTasks ?? 0}
                  </p>
                  <p className="text-xs text-slate-500">To Do</p>
                </div>
                <div className="rounded-lg bg-white p-3 text-center ring-1 ring-slate-200/70">
                  <p className="text-xl font-semibold text-blue-700">
                    {taskStats?.inProgressTasks ?? 0}
                  </p>
                  <p className="text-xs text-slate-500">In Progress</p>
                </div>
                <div className="rounded-lg bg-white p-3 text-center ring-1 ring-slate-200/70">
                  <p className="text-xl font-semibold text-amber-700">
                    {taskStats?.inReviewTasks ?? 0}
                  </p>
                  <p className="text-xs text-slate-500">In Review</p>
                </div>
                <div className="rounded-lg bg-white p-3 text-center ring-1 ring-slate-200/70">
                  <p className="text-xl font-semibold text-emerald-700">
                    {taskStats?.completedTasks ?? 0}
                  </p>
                  <p className="text-xs text-slate-500">Done</p>
                </div>
              </div>
            </div>
          </div>

          <aside className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/70 p-5">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Owner</p>
              <Link
                to={`/team/${project.owner?.id}`}
                className="mt-2 flex items-center gap-2.5 rounded-lg bg-white p-2.5 ring-1 ring-slate-200/70 transition-colors hover:ring-indigo-300"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700">
                  {getInitials(project.owner?.name)}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900">
                    {project.owner?.name}
                  </p>
                  <p className="truncate text-xs text-slate-500">{project.owner?.email}</p>
                </div>
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Start</p>
                <p className="mt-1 inline-flex items-center gap-1.5 text-slate-800">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" />
                  {formatShortDate(project.startDate)}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Deadline
                </p>
                <p className="mt-1 inline-flex items-center gap-1.5 text-slate-800">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" />
                  {formatShortDate(project.deadline)}
                </p>
              </div>
            </div>

            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Your Access Level
              </p>
              <span
                className={`mt-1.5 inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${
                  ROLE_BADGE_CLASSES[permissions?.projectRole] || ROLE_BADGE_CLASSES[ROLES.TEAM_MEMBER]
                }`}
              >
                {ROLE_LABELS[permissions?.projectRole] || permissions?.projectRole}
              </span>
            </div>
          </aside>
        </div>
      </section>

      {/* Creative Production Workflow — 4-Stage Progress */}
      {Array.isArray(project.stageProgress) &&
        project.stageProgress.some((stage) => stage.totalTasks > 0) && (
          <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Production Workflow Stages
                </h2>
                <p className="text-xs text-slate-500">
                  Stage-wise progress calculated directly from live MongoDB tasks
                </p>
              </div>
              <Link
                to={`/board?project=${project.id}`}
                className="text-xs font-semibold text-indigo-600 hover:underline"
              >
                Open Kanban Board →
              </Link>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {project.stageProgress.map((stage) => (
                <Link
                  key={stage.key}
                  to={`/tasks?project=${project.id}&stage=${stage.key}`}
                  className="group rounded-xl border border-slate-200 bg-slate-50/70 p-4 transition-all hover:border-indigo-300 hover:bg-white hover:shadow-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-indigo-600">
                      Stage {stage.order}
                    </span>
                    <span className="text-xs font-semibold text-slate-900">
                      {stage.progress}%
                    </span>
                  </div>
                  <h3 className="mt-1 text-sm font-semibold text-slate-900 group-hover:text-indigo-700">
                    {stage.label}
                  </h3>
                  <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-indigo-600 transition-all"
                      style={{ width: `${stage.progress}%` }}
                    />
                  </div>
                  <p className="mt-2 text-[11px] text-slate-500">
                    {stage.completedTasks}/{stage.totalTasks} completed
                    {stage.inProgressTasks > 0 ? ` · ${stage.inProgressTasks} active` : ''}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        )}

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-slate-900">
              Project Members ({project.memberCount})
            </h2>
          </div>

          {permissions?.canManageMembers && (
            <form
              onSubmit={handleAddMember}
              className="mt-4 flex flex-col gap-3 rounded-xl bg-slate-50 p-4 sm:flex-row sm:items-end"
            >
              <div className="flex-1">
                <label
                  htmlFor="add-member-user"
                  className="mb-1 block text-xs font-medium text-slate-600"
                >
                  Add team member
                </label>
                <select
                  id="add-member-user"
                  value={selectedUserId}
                  onChange={(e) => setSelectedUserId(e.target.value)}
                  disabled={addingMember}
                  className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                >
                  <option value="">
                    {availableUsers.length ? 'Select a user...' : 'No other active users available'}
                  </option>
                  {availableUsers.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.name} ({user.email})
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:w-44">
                <label
                  htmlFor="add-member-role"
                  className="mb-1 block text-xs font-medium text-slate-600"
                >
                  Project role
                </label>
                <select
                  id="add-member-role"
                  value={selectedRole}
                  onChange={(e) => setSelectedRole(e.target.value)}
                  disabled={addingMember}
                  className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                >
                  {PROJECT_MEMBER_ROLE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                disabled={addingMember || !selectedUserId}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {addingMember ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <UserPlus className="h-4 w-4" />
                )}
                Add
              </button>
            </form>
          )}

          <ul className="mt-4 divide-y divide-slate-100">
            {project.members.map((member) => {
              const memberId = member.user.id;
              const isBusy = busyMemberId === memberId;

              return (
                <li
                  key={memberId}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                >
                  <Link
                    to={`/team/${memberId}`}
                    className="flex min-w-0 items-center gap-3 hover:opacity-85"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700">
                      {getInitials(member.user.name)}
                    </span>
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 truncate text-sm font-medium text-slate-900">
                        {member.user.name}
                        {member.isOwner && (
                          <span
                            title="Project Owner"
                            className="inline-flex items-center gap-0.5 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 ring-1 ring-inset ring-amber-200"
                          >
                            <Crown className="h-2.5 w-2.5" />
                            Owner
                          </span>
                        )}
                      </p>
                      <p className="truncate text-xs text-slate-500">{member.user.email}</p>
                    </div>
                  </Link>

                  <div className="flex items-center gap-2">
                    {permissions?.canManageMembers && !member.isOwner ? (
                      <>
                        <select
                          value={member.role}
                          onChange={(e) => handleMemberRoleChange(memberId, e.target.value)}
                          disabled={isBusy}
                          aria-label={`Project role for ${member.user.name}`}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                        >
                          {PROJECT_MEMBER_ROLE_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => handleRemoveMember(memberId, member.user.name)}
                          disabled={isBusy}
                          title={`Remove ${member.user.name}`}
                          className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                        >
                          {isBusy ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <UserMinus className="h-4 w-4" />
                          )}
                        </button>
                      </>
                    ) : (
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${
                          ROLE_BADGE_CLASSES[member.role] || ROLE_BADGE_CLASSES[ROLES.TEAM_MEMBER]
                        }`}
                      >
                        {ROLE_LABELS[member.role] || member.role}
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <ProjectActivityTimeline
          projectId={project.id}
          refreshKey={activityRefreshKey}
        />
      </div>
    </main>
  );
}

export default ProjectDetailsPage;
