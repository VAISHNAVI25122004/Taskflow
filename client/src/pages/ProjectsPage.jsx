import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  FolderKanban,
  Plus,
  Search,
  Users,
} from 'lucide-react';
import { fetchProjects } from '../api/projects.js';
import { getApiErrorMessage } from '../api/axios.js';
import { useAuth } from '../context/AuthContext.jsx';
import { ROLES } from '../constants/roles.js';
import {
  CATEGORY_GRADIENTS,
  PROJECT_CATEGORY_LABELS,
  PROJECT_CATEGORY_OPTIONS,
  PROJECT_STATUS_BADGE_CLASSES,
  PROJECT_STATUS_LABELS,
  PROJECT_STATUS_OPTIONS,
  formatShortDate,
} from '../constants/projects.js';
import { Spinner } from '../components/Spinner.jsx';

function ProjectCard({ project }) {
  const gradient =
    CATEGORY_GRADIENTS[project.category] || 'from-slate-600 to-slate-800';
  const [imgError, setImgError] = useState(false);

  return (
    <Link
      to={`/projects/${project.id}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-all hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md"
    >
      <div className="relative h-36 w-full overflow-hidden">
        {project.coverImage && !imgError ? (
          <img
            src={project.coverImage}
            alt={project.title}
            onError={() => setImgError(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className={`flex h-full w-full items-end bg-gradient-to-br ${gradient} p-4`}>
            <span className="rounded-md bg-white/20 px-2 py-0.5 text-xs font-medium text-white backdrop-blur-sm">
              {PROJECT_CATEGORY_LABELS[project.category] || project.category}
            </span>
          </div>
        )}
        <span
          className={`absolute right-3 top-3 inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset backdrop-blur-sm ${
            PROJECT_STATUS_BADGE_CLASSES[project.status] ||
            'bg-white/90 text-slate-700 ring-slate-200'
          }`}
        >
          {PROJECT_STATUS_LABELS[project.status] || project.status}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <p className="text-xs font-medium text-indigo-600">
          {PROJECT_CATEGORY_LABELS[project.category] || project.category}
        </p>
        <h2 className="mt-1 line-clamp-1 text-base font-semibold text-slate-900 group-hover:text-indigo-700">
          {project.title}
        </h2>
        <p className="mt-1.5 line-clamp-2 min-h-[2.5rem] text-sm text-slate-600">
          {project.description || 'No description provided yet.'}
        </p>

        <div className="mt-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-600">
              Progress ({project.taskStats?.completedTasks ?? 0}/
              {project.taskStats?.totalTasks ?? 0} tasks)
            </span>
            <span className="font-semibold text-slate-900">{project.progress ?? 0}%</span>
          </div>
          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-indigo-600 transition-all"
              style={{ width: `${project.progress ?? 0}%` }}
            />
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5" />
            {project.memberCount} {project.memberCount === 1 ? 'member' : 'members'}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5" />
            {formatShortDate(project.deadline)}
          </span>
        </div>
      </div>
    </Link>
  );
}

export function ProjectsPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const canCreate = [ROLES.ADMIN, ROLES.PROJECT_MANAGER].includes(user?.globalRole);

  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [category, setCategory] = useState(searchParams.get('category') || '');
  const [status, setStatus] = useState(searchParams.get('status') || '');
  const [sort, setSort] = useState(searchParams.get('sort') || 'newest');

  useEffect(() => {
    const nextParams = new URLSearchParams();
    if (search.trim()) nextParams.set('q', search.trim());
    if (category) nextParams.set('category', category);
    if (status) nextParams.set('status', status);
    if (sort !== 'newest') nextParams.set('sort', sort);
    setSearchParams(nextParams, { replace: true });
  }, [search, category, status, sort, setSearchParams]);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { sort };
      if (search.trim()) params.q = search.trim();
      if (category) params.category = category;
      if (status) params.status = status;

      const data = await fetchProjects(params);
      setProjects(data.projects || []);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load projects.'));
    } finally {
      setLoading(false);
    }
  }, [search, category, status, sort]);

  useEffect(() => {
    const timer = setTimeout(loadProjects, search ? 250 : 0);
    return () => clearTimeout(timer);
  }, [loadProjects, search]);

  const hasFilters = Boolean(search.trim() || category || status);

  return (
    <main className="mx-auto max-w-6xl px-6 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Projects</h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage authorized projects, categories, status, and live task progress.
          </p>
        </div>

        {canCreate && (
          <Link
            to="/projects/new"
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            New Project
          </Link>
        )}
      </div>

      <section className="mt-6 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects..."
            aria-label="Search projects"
            className="block w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
          />
        </div>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          aria-label="Filter by category"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
        >
          <option value="">All Categories</option>
          {PROJECT_CATEGORY_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          aria-label="Filter by status"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
        >
          <option value="">All Statuses</option>
          {PROJECT_STATUS_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          aria-label="Sort projects"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
        >
          <option value="newest">Sort: Newest</option>
          <option value="oldest">Sort: Oldest</option>
          <option value="deadline">Sort: Deadline</option>
          <option value="title">Sort: Title (A–Z)</option>
        </select>
      </section>

      {error && (
        <div
          role="alert"
          className="mt-6 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-20">
          <Spinner label="Loading projects..." />
        </div>
      ) : projects.length === 0 ? (
        <section className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
            <FolderKanban className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-slate-900">
            {hasFilters ? 'No matching projects' : 'No projects yet'}
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            {hasFilters
              ? 'Try clearing or adjusting your search and filter criteria.'
              : canCreate
              ? 'Create your first project to start organizing teams and tasks.'
              : 'You have not been added to any projects yet.'}
          </p>
          {hasFilters ? (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setCategory('');
                setStatus('');
              }}
              className="mt-5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Clear filters
            </button>
          ) : canCreate ? (
            <Link
              to="/projects/new"
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              Create Project
            </Link>
          ) : null}
        </section>
      ) : (
        <section className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => (
            <ProjectCard key={project.id} project={project} />
          ))}
        </section>
      )}
    </main>
  );
}

export default ProjectsPage;
