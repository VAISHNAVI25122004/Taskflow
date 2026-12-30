import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  Bell,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  FolderKanban,
  KanbanSquare,
  LayoutDashboard,
  ListTodo,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  Shield,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { fetchNotifications } from '../api/notifications.js';
import { ROLE_BADGE_CLASSES, ROLE_LABELS, ROLES } from '../constants/roles.js';

function getInitials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

function getRouteMeta(pathname) {
  if (pathname.startsWith('/projects/new')) {
    return {
      title: 'Create Project',
      breadcrumbs: [
        { label: 'TaskFlow', to: '/dashboard' },
        { label: 'Projects', to: '/projects' },
        { label: 'New Project' },
      ],
    };
  }
  if (/^\/projects\/[^/]+\/edit$/.test(pathname)) {
    const projectId = pathname.split('/')[2];
    return {
      title: 'Edit Project',
      breadcrumbs: [
        { label: 'TaskFlow', to: '/dashboard' },
        { label: 'Projects', to: '/projects' },
        { label: 'Project', to: `/projects/${projectId}` },
        { label: 'Edit' },
      ],
    };
  }
  if (pathname.startsWith('/projects/')) {
    return {
      title: 'Project Details',
      breadcrumbs: [
        { label: 'TaskFlow', to: '/dashboard' },
        { label: 'Projects', to: '/projects' },
        { label: 'Details' },
      ],
    };
  }
  if (pathname.startsWith('/projects')) {
    return {
      title: 'Projects',
      breadcrumbs: [{ label: 'TaskFlow', to: '/dashboard' }, { label: 'Projects' }],
    };
  }
  if (pathname.startsWith('/tasks/')) {
    return {
      title: 'Task Details',
      breadcrumbs: [
        { label: 'TaskFlow', to: '/dashboard' },
        { label: 'Tasks', to: '/tasks' },
        { label: 'Details' },
      ],
    };
  }
  if (pathname.startsWith('/tasks')) {
    return {
      title: 'My Tasks',
      breadcrumbs: [{ label: 'TaskFlow', to: '/dashboard' }, { label: 'Tasks' }],
    };
  }
  if (pathname.startsWith('/board')) {
    return {
      title: 'Kanban Board',
      breadcrumbs: [{ label: 'TaskFlow', to: '/dashboard' }, { label: 'Kanban Board' }],
    };
  }
  if (pathname.startsWith('/team/')) {
    return {
      title: 'Member Profile',
      breadcrumbs: [
        { label: 'TaskFlow', to: '/dashboard' },
        { label: 'Team', to: '/team' },
        { label: 'Profile' },
      ],
    };
  }
  if (pathname.startsWith('/team')) {
    return {
      title: 'Team Directory',
      breadcrumbs: [{ label: 'TaskFlow', to: '/dashboard' }, { label: 'Team' }],
    };
  }
  if (pathname.startsWith('/activity')) {
    return {
      title: 'Activity History',
      breadcrumbs: [{ label: 'TaskFlow', to: '/dashboard' }, { label: 'Activity History' }],
    };
  }
  if (pathname.startsWith('/notifications')) {
    return {
      title: 'Notifications',
      breadcrumbs: [{ label: 'TaskFlow', to: '/dashboard' }, { label: 'Notifications' }],
    };
  }
  if (pathname.startsWith('/settings')) {
    return {
      title: 'Settings',
      breadcrumbs: [{ label: 'TaskFlow', to: '/dashboard' }, { label: 'Settings' }],
    };
  }
  if (pathname.startsWith('/profile')) {
    return {
      title: 'Profile',
      breadcrumbs: [{ label: 'TaskFlow', to: '/dashboard' }, { label: 'Profile' }],
    };
  }
  if (pathname.startsWith('/admin')) {
    return {
      title: 'Admin Console',
      breadcrumbs: [{ label: 'TaskFlow', to: '/dashboard' }, { label: 'Admin' }],
    };
  }
  return {
    title: 'Dashboard',
    breadcrumbs: [{ label: 'TaskFlow', to: '/dashboard' }, { label: 'Dashboard' }],
  };
}

export function AppShell({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [headerSearch, setHeaderSearch] = useState('');
  const [unreadCount, setUnreadCount] = useState(0);

  const profileMenuRef = useRef(null);
  const routeMeta = useMemo(() => getRouteMeta(location.pathname), [location.pathname]);

  const loadUnreadCount = useCallback(async () => {
    try {
      const data = await fetchNotifications({ unreadOnly: true, limit: 1 });
      setUnreadCount(data.unreadCount ?? 0);
    } catch {
      // Keep previous badge silently if offline or unauthorized.
    }
  }, []);

  useEffect(() => {
    loadUnreadCount();
    const timer = setInterval(loadUnreadCount, 60000);
    const onNotificationsUpdated = () => loadUnreadCount();
    window.addEventListener('taskflow:notifications-updated', onNotificationsUpdated);
    return () => {
      clearInterval(timer);
      window.removeEventListener('taskflow:notifications-updated', onNotificationsUpdated);
    };
  }, [loadUnreadCount, location.pathname]);

  // Close drawer & profile menu on route change.
  useEffect(() => {
    setMobileOpen(false);
    setProfileOpen(false);
  }, [location.pathname]);

  // Escape dismisses drawer & dropdown.
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setMobileOpen(false);
        setProfileOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Close profile menu on outside click.
  useEffect(() => {
    if (!profileOpen) return;
    const onClickOutside = (event) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, [profileOpen]);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      navigate('/login', { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

  const handleHeaderSearch = (event) => {
    event.preventDefault();
    const trimmed = headerSearch.trim();
    if (trimmed) {
      navigate(`/tasks?q=${encodeURIComponent(trimmed)}`);
    } else {
      navigate('/tasks');
    }
  };

  const navItems = useMemo(
    () => [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/projects', label: 'Projects', icon: FolderKanban },
      { to: '/tasks', label: 'My Tasks', icon: ListTodo },
      { to: '/board', label: 'Kanban Board', icon: KanbanSquare },
      { to: '/team', label: 'Team', icon: Users },
      { to: '/activity', label: 'Activity History', icon: Activity },
      {
        to: '/notifications',
        label: 'Notifications',
        icon: Bell,
        badge: unreadCount > 0 ? unreadCount : null,
      },
      { to: '/settings', label: 'Settings', icon: Settings },
      ...(user?.globalRole === ROLES.ADMIN
        ? [{ to: '/admin', label: 'Admin', icon: Shield }]
        : []),
    ],
    [unreadCount, user?.globalRole]
  );

  const initials = getInitials(user?.name) || 'TF';
  const roleLabel = ROLE_LABELS[user?.globalRole] || user?.globalRole;
  const roleBadgeClass =
    ROLE_BADGE_CLASSES[user?.globalRole] || ROLE_BADGE_CLASSES[ROLES.TEAM_MEMBER];

  const sidebarLinkClass = (isCollapsed) => ({ isActive }) =>
    `group relative flex items-center rounded-xl text-sm font-medium transition-colors ${
      isCollapsed ? 'justify-center p-2.5' : 'gap-3 px-3 py-2.5'
    } ${
      isActive
        ? 'bg-indigo-600 text-white shadow-sm'
        : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
    }`;

  const renderSidebarContent = (isCollapsed, isMobile = false) => (
    <div className="flex h-full flex-col bg-[#0f172a] text-slate-200">
      {/* Brand row */}
      <div
        className={`flex h-16 shrink-0 items-center border-b border-slate-800/90 ${
          isCollapsed && !isMobile ? 'justify-center px-2' : 'justify-between px-4'
        }`}
      >
        <Link to="/dashboard" className="flex items-center gap-2.5 text-white">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
            <CheckSquare className="h-4.5 w-4.5" />
          </span>
          {(!isCollapsed || isMobile) && (
            <div className="leading-tight">
              <span className="block text-base font-semibold tracking-tight">TaskFlow</span>
              <span className="block text-[10px] font-medium uppercase tracking-wider text-slate-400">
                Production OS
              </span>
            </div>
          )}
        </Link>

        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close sidebar"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        ) : null}
      </div>

      {/* Navigation items */}
      <nav
        aria-label={isMobile ? 'Mobile sidebar navigation' : 'Sidebar navigation'}
        className="flex-1 space-y-1 overflow-y-auto px-3 py-4"
      >
        {navItems.map(({ to, label, icon: Icon, badge }) => (
          <NavLink
            key={to}
            to={to}
            title={isCollapsed && !isMobile ? label : undefined}
            className={sidebarLinkClass(isCollapsed && !isMobile)}
          >
            <Icon className="h-4 w-4 shrink-0" />
            {(!isCollapsed || isMobile) && (
              <>
                <span className="flex-1 truncate">{label}</span>
                {badge !== null && badge !== undefined && (
                  <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-semibold text-white">
                    {badge > 99 ? '99+' : badge}
                  </span>
                )}
              </>
            )}
            {isCollapsed && !isMobile && badge !== null && badge !== undefined && (
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-[#0f172a]" />
            )}
          </NavLink>
        ))}
      </nav>

      {/* Bottom collapse & user bar */}
      <div className="shrink-0 border-t border-slate-800/90 p-3">
        {!isMobile && (
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={`mb-2 flex w-full items-center rounded-xl text-xs font-medium text-slate-400 transition-colors hover:bg-slate-800/80 hover:text-white ${
              collapsed ? 'justify-center p-2.5' : 'gap-2.5 px-3 py-2'
            }`}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4 shrink-0" />
            ) : (
              <>
                <PanelLeftClose className="h-4 w-4 shrink-0" />
                <span>Collapse sidebar</span>
              </>
            )}
          </button>
        )}

        <Link
          to="/profile"
          className={`flex items-center rounded-xl bg-slate-900/80 transition-colors hover:bg-slate-800 ${
            isCollapsed && !isMobile ? 'justify-center p-2' : 'gap-2.5 p-2.5'
          }`}
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-500/20 text-xs font-semibold text-indigo-200 ring-1 ring-inset ring-indigo-400/30">
            {initials}
          </span>
          {(!isCollapsed || isMobile) && (
            <div className="min-w-0 leading-tight">
              <p className="truncate text-xs font-semibold text-white">{user?.name}</p>
              <p className="truncate text-[11px] text-slate-400">{roleLabel}</p>
            </div>
          )}
        </Link>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen overflow-x-clip bg-slate-50 text-slate-900">
      {/* Desktop persistent dark navy sidebar */}
      <aside
        className={`hidden shrink-0 transition-all duration-200 lg:sticky lg:top-0 lg:block lg:h-screen ${
          collapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        {renderSidebarContent(collapsed, false)}
      </aside>

      {/* Mobile & tablet slide-over sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-72 max-w-[82vw] shadow-2xl">
            {renderSidebarContent(false, true)}
          </aside>
        </div>
      )}

      {/* Light workspace column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="flex min-h-16 items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation menu"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>

              <div className="min-w-0">
                <nav
                  aria-label="Breadcrumb"
                  className="hidden items-center gap-1 text-[11px] font-medium text-slate-400 sm:flex"
                >
                  {routeMeta.breadcrumbs.map((crumb, idx) => (
                    <span key={`${crumb.label}-${idx}`} className="inline-flex items-center gap-1">
                      {idx > 0 && <ChevronRight className="h-3 w-3 shrink-0" />}
                      {crumb.to ? (
                        <Link to={crumb.to} className="hover:text-indigo-600">
                          {crumb.label}
                        </Link>
                      ) : (
                        <span className="text-slate-600">{crumb.label}</span>
                      )}
                    </span>
                  ))}
                </nav>
                <p className="truncate text-base font-semibold tracking-tight text-slate-900">
                  {routeMeta.title}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
              {/* Quick search */}
              <form onSubmit={handleHeaderSearch} className="relative hidden md:block">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={headerSearch}
                  onChange={(e) => setHeaderSearch(e.target.value)}
                  placeholder="Search tasks..."
                  aria-label="Quick task search"
                  className="w-48 rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 transition-all focus:w-64 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-200"
                />
              </form>

              {/* Notification bell */}
              <Link
                to="/notifications"
                aria-label="Notifications"
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-indigo-700"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-semibold text-white ring-2 ring-white">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </Link>

              {/* User profile dropdown */}
              <div className="relative" ref={profileMenuRef}>
                <button
                  type="button"
                  onClick={() => setProfileOpen((prev) => !prev)}
                  aria-expanded={profileOpen}
                  aria-haspopup="menu"
                  className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white p-1 pr-2 text-left transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-indigo-100 text-[11px] font-semibold text-indigo-700">
                    {initials}
                  </span>
                  <span className="hidden max-w-[120px] truncate text-xs font-semibold text-slate-800 sm:inline">
                    {user?.name}
                  </span>
                  <ChevronDown className="hidden h-3.5 w-3.5 text-slate-400 sm:inline" />
                </button>

                {profileOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-60 rounded-xl border border-slate-200 bg-white p-2 shadow-xl"
                  >
                    <div className="border-b border-slate-100 px-3 py-2.5">
                      <p className="truncate text-sm font-semibold text-slate-900">{user?.name}</p>
                      <p className="truncate text-xs text-slate-500">{user?.email}</p>
                      <span
                        className={`mt-1.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-medium ring-1 ring-inset ${roleBadgeClass}`}
                      >
                        {roleLabel}
                      </span>
                    </div>
                    <div className="mt-1 space-y-0.5">
                      <Link
                        to="/profile"
                        role="menuitem"
                        className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <UserIcon className="h-3.5 w-3.5 text-slate-400" />
                        Profile
                      </Link>
                      <Link
                        to="/settings"
                        role="menuitem"
                        className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Settings className="h-3.5 w-3.5 text-slate-400" />
                        Settings
                      </Link>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleLogout}
                        disabled={loggingOut}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-60"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        {loggingOut ? 'Signing out...' : 'Log out'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        <div key={location.pathname} className="animate-page-enter flex-1">
          {children}
        </div>
      </div>
    </div>
  );
}

export default AppShell;
