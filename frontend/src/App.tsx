import { Suspense, lazy } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { RoleGuard } from "./components/auth/RoleGuard";
import { AppShell } from "./components/layout/AppShell";
import { ErrorBoundary, Skeleton } from "./components/ui";
import { queryClient } from "./lib/queryClient";

const AtlasPage = lazy(() => import("./pages/AtlasPage"));
const LoginPage = lazy(() => import("./pages/LoginPage"));
const RegisterPage = lazy(() => import("./pages/RegisterPage"));
const CauseEffectPage = lazy(() => import("./features/cause-effect/CauseEffectPage"));
const StoryMapsPage = lazy(() => import("./features/storymaps/StoryMapsPage"));
const NotebookPage = lazy(() => import("./features/notebook/NotebookPage"));
const QuizStudioPage = lazy(() => import("./features/quiz/QuizStudioPage"));
const ProfilePage = lazy(() => import("./features/profile/ProfilePage"));
const TeacherStudioPage = lazy(() => import("./features/teacher/TeacherStudioPage"));
const AdminStudioPage = lazy(() => import("./features/admin/AdminStudioPage"));

function PageFallback() {
  return (
    <div className="space-y-4 py-4" aria-label="Sayfa yükleniyor">
      <Skeleton variant="text" className="h-8 w-64" />
      <Skeleton variant="block" className="h-48" />
    </div>
  );
}

export function AppRoutes() {
  return (
    <AppShell>
      <ErrorBoundary>
        <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route path="/" element={<AtlasPage />} />
            <Route path="/giris" element={<LoginPage />} />
            <Route path="/kayit" element={<RegisterPage />} />
            <Route path="/neden-sonuc" element={<CauseEffectPage />} />
            <Route path="/storymaps/*" element={<StoryMapsPage />} />
            <Route path="/quiz" element={<QuizStudioPage />} />
            <Route
              path="/profil"
              element={
                <RoleGuard allowedRoles={["registered", "teacher", "admin"]}>
                  <ProfilePage />
                </RoleGuard>
              }
            />
            <Route
              path="/defter"
              element={
                <RoleGuard allowedRoles={["registered", "teacher", "admin"]}>
                  <NotebookPage />
                </RoleGuard>
              }
            />
            <Route
              path="/ogretmen"
              element={
                <RoleGuard allowedRoles={["teacher", "admin"]}>
                  <TeacherStudioPage />
                </RoleGuard>
              }
            />
            <Route
              path="/yonetim"
              element={
                <RoleGuard allowedRoles={["admin"]}>
                  <AdminStudioPage />
                </RoleGuard>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </AppShell>
  );
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
