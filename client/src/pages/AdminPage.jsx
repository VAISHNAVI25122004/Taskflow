import { ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export function AdminPage() {
  const { user } = useAuth();

  return (
    <main className="mx-auto max-w-4xl px-6 py-10">
      <section className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-semibold text-slate-900">Admin Console</h1>
            <p className="text-sm text-slate-600">
              Restricted area accessible only to application administrators.
            </p>
          </div>
        </div>
        <p className="mt-6 rounded-lg bg-slate-50 p-4 text-sm text-slate-700">
          Signed in as <span className="font-medium">{user?.email}</span> with role{' '}
          <span className="font-medium">{user?.globalRole}</span>. User management endpoints will
          be wired in a subsequent phase.
        </p>
      </section>
    </main>
  );
}

export default AdminPage;
