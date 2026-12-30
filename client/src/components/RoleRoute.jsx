import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { ROLE_LABELS } from '../constants/roles.js';
import { ProtectedRoute } from './ProtectedRoute.jsx';

function RoleGate({ allowedRoles, children }) {
  const { user } = useAuth();

  if (!allowedRoles.includes(user?.globalRole)) {
    const allowedLabels = allowedRoles.map((r) => ROLE_LABELS[r] || r).join(', ');
    return (
      <main className="mx-auto max-w-lg px-6 py-16">
        <section className="rounded-xl border border-rose-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-xl font-semibold text-slate-900">Access Denied</h1>
          <p className="mt-2 text-sm text-slate-600">
            This page requires <span className="font-medium">{allowedLabels}</span> permissions.
            Your current role is{' '}
            <span className="font-medium">
              {ROLE_LABELS[user?.globalRole] || user?.globalRole}
            </span>
            .
          </p>
          <p className="mt-2 text-xs text-slate-500">
            Authorization is also enforced independently by the backend API.
          </p>
          <Link
            to="/dashboard"
            className="mt-6 inline-flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-700"
          >
            Back to Dashboard
          </Link>
        </section>
      </main>
    );
  }

  return children;
}

export function RoleRoute({ allowedRoles, children }) {
  return (
    <ProtectedRoute>
      <RoleGate allowedRoles={allowedRoles}>{children}</RoleGate>
    </ProtectedRoute>
  );
}

export default RoleRoute;
