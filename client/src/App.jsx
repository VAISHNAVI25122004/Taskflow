import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { ToastProvider } from './components/ui/ToastProvider.jsx';
import { ProtectedRoute } from './components/ProtectedRoute.jsx';
import { RoleRoute } from './components/RoleRoute.jsx';
import { AuthenticatedLayout } from './components/AuthenticatedLayout.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { RegisterPage } from './pages/RegisterPage.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { ProfilePage } from './pages/ProfilePage.jsx';
import { SettingsPage } from './pages/SettingsPage.jsx';
import { AdminPage } from './pages/AdminPage.jsx';
import { ProjectsPage } from './pages/ProjectsPage.jsx';
import { CreateProjectPage } from './pages/CreateProjectPage.jsx';
import { EditProjectPage } from './pages/EditProjectPage.jsx';
import { ProjectDetailsPage } from './pages/ProjectDetailsPage.jsx';
import { TeamPage } from './pages/TeamPage.jsx';
import { MemberProfilePage } from './pages/MemberProfilePage.jsx';
import { TasksPage } from './pages/TasksPage.jsx';
import { TaskDetailsPage } from './pages/TaskDetailsPage.jsx';
import { KanbanBoardPage } from './pages/KanbanBoardPage.jsx';
import { ActivityHistoryPage } from './pages/ActivityHistoryPage.jsx';
import { NotificationsPage } from './pages/NotificationsPage.jsx';
import { ROLES } from './constants/roles.js';

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <AuthenticatedLayout>
                    <DashboardPage />
                  </AuthenticatedLayout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/projects"
              element={
                <ProtectedRoute>
                  <AuthenticatedLayout>
                    <ProjectsPage />
                  </AuthenticatedLayout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/projects/new"
              element={
                <RoleRoute allowedRoles={[ROLES.ADMIN, ROLES.PROJECT_MANAGER]}>
                  <AuthenticatedLayout>
                    <CreateProjectPage />
                  </AuthenticatedLayout>
                </RoleRoute>
              }
            />

            <Route
              path="/projects/:projectId"
              element={
                <ProtectedRoute>
                  <AuthenticatedLayout>
                    <ProjectDetailsPage />
                  </AuthenticatedLayout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/projects/:projectId/edit"
              element={
                <ProtectedRoute>
                  <AuthenticatedLayout>
                    <EditProjectPage />
                  </AuthenticatedLayout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/team"
              element={
                <ProtectedRoute>
                  <AuthenticatedLayout>
                    <TeamPage />
                  </AuthenticatedLayout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/team/:userId"
              element={
                <ProtectedRoute>
                  <AuthenticatedLayout>
                    <MemberProfilePage />
                  </AuthenticatedLayout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/tasks"
              element={
                <ProtectedRoute>
                  <AuthenticatedLayout>
                    <TasksPage />
                  </AuthenticatedLayout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/tasks/:taskId"
              element={
                <ProtectedRoute>
                  <AuthenticatedLayout>
                    <TaskDetailsPage />
                  </AuthenticatedLayout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/board"
              element={
                <ProtectedRoute>
                  <AuthenticatedLayout>
                    <KanbanBoardPage />
                  </AuthenticatedLayout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/activity"
              element={
                <ProtectedRoute>
                  <AuthenticatedLayout>
                    <ActivityHistoryPage />
                  </AuthenticatedLayout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/notifications"
              element={
                <ProtectedRoute>
                  <AuthenticatedLayout>
                    <NotificationsPage />
                  </AuthenticatedLayout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/settings"
              element={
                <ProtectedRoute>
                  <AuthenticatedLayout>
                    <SettingsPage />
                  </AuthenticatedLayout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <AuthenticatedLayout>
                    <ProfilePage />
                  </AuthenticatedLayout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/admin"
              element={
                <RoleRoute allowedRoles={[ROLES.ADMIN]}>
                  <AuthenticatedLayout>
                    <AdminPage />
                  </AuthenticatedLayout>
                </RoleRoute>
              }
            />

            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
