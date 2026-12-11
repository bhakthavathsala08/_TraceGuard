import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { AssessmentReportPage } from './pages/AssessmentReportPage';
import { AuthPage } from './pages/AuthPage';
import { CodeWorkspace } from './pages/CodeWorkspace';
import { LandingPage } from './pages/LandingPage';
import { ProfilePage } from './pages/ProfilePage';
import { StudentDashboard } from './pages/StudentDashboard';
import { TAAnalyticsPage } from './pages/TAAnalyticsPage';
import { TADashboard } from './pages/TADashboard';
import { VivaPage } from './pages/VivaPage';

function ProtectedRoute({ children, role }: { children: React.ReactNode; role?: 'student' | 'ta' }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F8FC] dark:bg-[#081222] text-sm text-slate-500">
        Loading TraceGuard 2.0 session...
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/auth?mode=login" replace />;
  }
  if (role && user.role !== role) {
    return <Navigate to={user.role === 'ta' ? '/ta/dashboard' : '/student/dashboard'} replace />;
  }
  return <>{children}</>;
}

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/auth" element={<AuthPage />} />

            <Route
              path="/student/dashboard"
              element={
                <ProtectedRoute role="student">
                  <StudentDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/workspace"
              element={
                <ProtectedRoute>
                  <CodeWorkspace />
                </ProtectedRoute>
              }
            />
            <Route
              path="/viva/:id"
              element={
                <ProtectedRoute>
                  <VivaPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/viva/:id/voice"
              element={
                <ProtectedRoute>
                  <VivaPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/viva/:id/video"
              element={
                <ProtectedRoute>
                  <VivaPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/assessment/:id"
              element={
                <ProtectedRoute>
                  <AssessmentReportPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <ProfilePage />
                </ProtectedRoute>
              }
            />

            <Route
              path="/ta/dashboard"
              element={
                <ProtectedRoute role="ta">
                  <TADashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/ta/analytics"
              element={
                <ProtectedRoute role="ta">
                  <TAAnalyticsPage />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
