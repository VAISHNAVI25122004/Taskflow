import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Clock, FolderKanban, Search, Users } from 'lucide-react';
import { fetchTeamMembers } from '../api/team.js';
import { getApiErrorMessage } from '../api/axios.js';
import { ROLE_BADGE_CLASSES, ROLE_LABELS, ROLES } from '../constants/roles.js';
import { Spinner } from '../components/Spinner.jsx';

function getInitials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

export function TeamPage() {
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');

  const loadTeam = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (search.trim()) params.q = search.trim();
      if (role) params.role = role;

      const data = await fetchTeamMembers(params);
      setMembers(data.members || []);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load team directory.'));
    } finally {
      setLoading(false);
    }
  }, [search, role]);

  useEffect(() => {
    const timer = setTimeout(loadTeam, search ? 250 : 0);
    return () => clearTimeout(timer);
  }, [loadTeam, search]);

  return (
    <main className="mx-auto max-w-6xl px-6 py-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Team Directory</h1>
        <p className="mt-1 text-sm text-slate-600">
          Browse team members with real workload and task completion statistics.
        </p>
      </div>

      <section className="mt-6 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or email..."
            aria-label="Search team members"
            className="block w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
          />
        </div>

        <select
          value={role}
          onChange={(e) => setRole(e.target.value)}
          aria-label="Filter by role"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
        >
          <option value="">All Roles</option>
          <option value={ROLES.ADMIN}>Admin</option>
          <option value={ROLES.PROJECT_MANAGER}>Project Manager</option>
          <option value={ROLES.TEAM_MEMBER}>Team Member</option>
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
          <Spinner label="Loading team members..." />
        </div>
      ) : members.length === 0 ? (
        <section className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Users className="mx-auto h-8 w-8 text-slate-400" />
          <h2 className="mt-3 text-base font-semibold text-slate-900">No team members found</h2>
          <p className="mt-1 text-sm text-slate-600">Try adjusting your search or role filter.</p>
        </section>
      ) : (
        <section className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {members.map((member) => {
            const stats = member.stats || {};
            return (
              <Link
                key={member.id}
                to={`/team/${member.id}`}
                className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-sm font-semibold text-indigo-700">
                      {getInitials(member.name)}
                    </span>
                    <div className="min-w-0">
                      <h2 className="truncate text-base font-semibold text-slate-900">
                        {member.name}
                      </h2>
                      <p className="truncate text-xs text-slate-500">{member.email}</p>
                    </div>
                  </div>
                </div>

                <div className="mt-3">
                  <span
                    className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium ring-1 ring-inset ${
                      ROLE_BADGE_CLASSES[member.globalRole] || ROLE_BADGE_CLASSES[ROLES.TEAM_MEMBER]
                    }`}
                  >
                    {ROLE_LABELS[member.globalRole] || member.globalRole}
                  </span>
                </div>

                <div className="mt-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-600">Completion rate</span>
                    <span className="font-semibold text-slate-900">
                      {stats.completionRate ?? 0}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all"
                      style={{ width: `${stats.completionRate ?? 0}%` }}
                    />
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3.5 text-center text-xs">
                  <div>
                    <p className="flex items-center justify-center gap-1 font-semibold text-slate-900">
                      <FolderKanban className="h-3.5 w-3.5 text-slate-400" />
                      {stats.activeProjectsCount ?? 0}
                    </p>
                    <p className="text-slate-500">Projects</p>
                  </div>
                  <div>
                    <p className="flex items-center justify-center gap-1 font-semibold text-slate-900">
                      <Clock className="h-3.5 w-3.5 text-blue-500" />
                      {stats.activeTasks ?? 0}
                    </p>
                    <p className="text-slate-500">Active</p>
                  </div>
                  <div>
                    <p className="flex items-center justify-center gap-1 font-semibold text-slate-900">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                      {stats.completedTasks ?? 0}
                    </p>
                    <p className="text-slate-500">Done</p>
                  </div>
                </div>
              </Link>
            );
          })}
        </section>
      )}
    </main>
  );
}

export default TeamPage;
