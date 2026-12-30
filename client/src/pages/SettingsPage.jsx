import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, LogOut, RefreshCw, ShieldCheck, UserCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { ROLE_BADGE_CLASSES, ROLE_LABELS, ROLES } from '../constants/roles.js';
import { useToast } from '../components/ui/ToastProvider.jsx';
import { Button } from '../components/ui/Button.jsx';

export function SettingsPage() {
  const { user, refreshUser, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [verifying, setVerifying] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const handleVerifySession = async () => {
    setVerifying(true);
    const updated = await refreshUser();
    setVerifying(false);
    if (updated) toast.success('Active session verified against MongoDB.');
    else toast.error('Unable to verify session. Please sign in again.');
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      navigate('/login', { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Settings</h1>
        <p className="mt-1 text-sm text-slate-600">
          Review your account identity, role permissions, and active session.
        </p>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
          <UserCircle className="h-5 w-5 text-indigo-600" />
          <h2 className="text-base font-semibold text-slate-900">Account Information</h2>
        </div>

        <dl className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl bg-slate-50 p-4">
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Full Name</dt>
            <dd className="mt-1 text-sm font-semibold text-slate-900">{user?.name}</dd>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Email</dt>
            <dd className="mt-1 text-sm font-medium text-slate-900">{user?.email}</dd>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Global Role</dt>
            <dd className="mt-1.5">
              <span
                className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${
                  ROLE_BADGE_CLASSES[user?.globalRole] || ROLE_BADGE_CLASSES[ROLES.TEAM_MEMBER]
                }`}
              >
                {ROLE_LABELS[user?.globalRole] || user?.globalRole}
              </span>
            </dd>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Status</dt>
            <dd className="mt-1.5 inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
              {user?.isActive ? 'Active' : 'Inactive'}
            </dd>
          </div>
        </dl>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
          <ShieldCheck className="h-5 w-5 text-indigo-600" />
          <h2 className="text-base font-semibold text-slate-900">Session Security</h2>
        </div>

        <p className="mt-4 text-sm text-slate-600">
          Authentication is stored securely in an <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">HttpOnly</code>{' '}
          JWT cookie verified on every backend request.
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Button variant="secondary" onClick={handleVerifySession} loading={verifying}>
            <RefreshCw className="h-4 w-4" />
            Verify Session
          </Button>
          <Button variant="danger" onClick={handleLogout} loading={loggingOut}>
            <LogOut className="h-4 w-4" />
            Sign out
          </Button>
        </div>
      </section>
    </main>
  );
}

export default SettingsPage;
