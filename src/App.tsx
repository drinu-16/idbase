import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import AuthPage from "./pages/AuthPage";
import Dashboard from "./pages/Dashboard";
import PatientDetail from "./pages/PatientDetail";
import TasksPage from "./pages/TasksPage";
import PatientListPage from "./pages/PatientListPage";
import PrintablePatientListPage from "./pages/PrintablePatientListPage";
import DischargeArchivePage from "./pages/DischargeArchivePage";
import OutpatientListPage from "./pages/OutpatientListPage";
import PrintOutpatientListPage from "./pages/PrintOutpatientListPage";
import PrintPatientResultsPage from "./pages/PrintPatientResultsPage";
import AdminUsersPage from "./pages/AdminUsersPage";
import ConsultsPage from "./pages/ConsultsPage";
import ConsultPatientProfile from "./pages/ConsultPatientProfile";
import PrintConsultPage from "./pages/PrintConsultPage";
import PrintOutpatientVisitPage from "./pages/PrintOutpatientVisitPage";
import PrintDischargeLetterPage from "./pages/PrintDischargeLetterPage";
import InstallPage from "./pages/InstallPage";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="flex min-h-screen items-center justify-center text-muted-foreground">Loading...</div>;
  if (!user) return <Navigate to="/auth" replace />;
  return <>{children}</>;
}

const AppRoutes = () => (
  <Routes>
    <Route path="/auth" element={<AuthPage />} />
    <Route path="/" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
    <Route path="/patient/:id" element={<ProtectedRoute><PatientDetail /></ProtectedRoute>} />
    <Route path="/patient/:id/print" element={<ProtectedRoute><PrintPatientResultsPage /></ProtectedRoute>} />
    <Route path="/tasks" element={<ProtectedRoute><TasksPage /></ProtectedRoute>} />
    <Route path="/patients" element={<ProtectedRoute><PatientListPage /></ProtectedRoute>} />
    <Route path="/patients/print" element={<ProtectedRoute><PrintablePatientListPage /></ProtectedRoute>} />
    <Route path="/discharge-archive" element={<ProtectedRoute><DischargeArchivePage /></ProtectedRoute>} />
    <Route path="/outpatients" element={<ProtectedRoute><OutpatientListPage /></ProtectedRoute>} />
    <Route path="/outpatients/print" element={<ProtectedRoute><PrintOutpatientListPage /></ProtectedRoute>} />
    <Route path="/outpatients/visit/:id/print" element={<ProtectedRoute><PrintOutpatientVisitPage /></ProtectedRoute>} />
    <Route path="/admin/users" element={<ProtectedRoute><AdminUsersPage /></ProtectedRoute>} />
    <Route path="/consults" element={<ProtectedRoute><ConsultsPage /></ProtectedRoute>} />
    <Route path="/consults/:id/profile" element={<ProtectedRoute><ConsultPatientProfile /></ProtectedRoute>} />
    <Route path="/consults/:id/print" element={<ProtectedRoute><PrintConsultPage /></ProtectedRoute>} />
    <Route path="/patient/:id/letter/:letterId/print" element={<ProtectedRoute><PrintDischargeLetterPage /></ProtectedRoute>} />
    <Route path="/install" element={<InstallPage />} />
    <Route path="*" element={<NotFound />} />
  </Routes>
);

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
