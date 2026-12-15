import { QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./AuthContext";
import { AuthShell } from "./components/AuthShell";
import { Layout } from "./components/Layout";
import { LoadingScreen } from "./components/ui/LoadingScreen";
import { queryClient } from "./lib/queryClient";
import { Accounts } from "./pages/Accounts";
import { AuthForm } from "./pages/AuthForm";
import { Consent } from "./pages/Consent";
import { Dashboard } from "./pages/Dashboard";
import { FriendBookings } from "./pages/FriendBookings";
import { Friends } from "./pages/Friends";
import { Profile } from "./pages/Profile";
import { Schedule } from "./pages/Schedule";

const DEFAULT_VIEW_KEY = "rio-tinto-default-view";

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return <LoadingScreen />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}

function AuthRedirect({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return <LoadingScreen />;
  }

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}

function DefaultRedirect() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return <LoadingScreen />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  const defaultView = localStorage.getItem(DEFAULT_VIEW_KEY) ?? "dashboard";
  return (
    <Navigate
      to={defaultView === "schedule" ? "/schedule" : "/dashboard"}
      replace
    />
  );
}

function AppRoutes() {
  return (
    <Routes>
      {/* Public routes — one shell, keyed content transitions between them */}
      <Route
        element={
          <AuthRedirect>
            <AuthShell />
          </AuthRedirect>
        }
      >
        <Route path="/login" element={<AuthForm />} />
        <Route path="/signup" element={<AuthForm />} />
      </Route>

      {/* OAuth consent for MCP clients (standalone, no auth shell) */}
      <Route path="/consent" element={<Consent />} />

      {/* Protected routes */}
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route index element={<DefaultRedirect />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="schedule" element={<Schedule />} />
        <Route path="accounts" element={<Accounts />} />
        <Route path="friends" element={<Friends />} />
        <Route path="friends/:friendId" element={<FriendBookings />} />
        <Route path="profile" element={<Profile />} />
      </Route>

      {/* Redirect unknown routes to login */}
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </QueryClientProvider>
    </BrowserRouter>
  );
}
