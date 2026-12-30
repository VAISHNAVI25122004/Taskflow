import { AppShell } from './AppShell.jsx';

export function AuthenticatedLayout({ children }) {
  return <AppShell>{children}</AppShell>;
}

export default AuthenticatedLayout;
