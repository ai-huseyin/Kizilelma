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
const ModulePlaceholderPage = lazy(() => import("./pages/ModulePlaceholderPage"));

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
            <Route
              path="/neden-sonuc"
              element={
                <ModulePlaceholderPage
                  sectionLabel="Bağlam Modülü"
                  title="Neden–Sonuç Matrisi"
                  description="Tarihsel olaylar arası doğrudan ve yapısal bağlantılar bir sonraki fazda bu ekranda görselleştirilecektir."
                />
              }
            />
            <Route
              path="/storymaps/*"
              element={
                <ModulePlaceholderPage
                  sectionLabel="Anlatı Modülü"
                  title="StoryMaps Oynatıcı"
                  description="Adım adım harita odaklamalı tarihsel anlatılar bu ekranda sunulacaktır."
                />
              }
            />
            <Route
              path="/quiz"
              element={
                <ModulePlaceholderPage
                  sectionLabel="Değerlendirme"
                  title="Dinamik Quiz Stüdyosu"
                  description="4 farklı soru tipiyle adaptif tarih değerlendirme ekranı burada yer alacaktır."
                />
              }
            />
            <Route
              path="/defter"
              element={
                <RoleGuard allowedRoles={["registered", "teacher", "admin"]}>
                  <ModulePlaceholderPage
                    sectionLabel="Kişisel Arşiv"
                    title="Çalışma Defteri"
                    description="Kaydettiğiniz devlet, olay, yıl ve StoryMap notlarınız burada listelenecektir."
                  />
                </RoleGuard>
              }
            />
            <Route
              path="/ogretmen"
              element={
                <RoleGuard allowedRoles={["teacher", "admin"]}>
                  <ModulePlaceholderPage
                    sectionLabel="Öğretmen Atölyesi"
                    title="Soru ve Sınıf Ödevi Yönetimi"
                    description="Soru önerme, 6 haneli katılım kodu oluşturma ve sınıf analizi araçları burada yer alacaktır."
                  />
                </RoleGuard>
              }
            />
            <Route
              path="/yonetim"
              element={
                <RoleGuard allowedRoles={["admin"]}>
                  <ModulePlaceholderPage
                    sectionLabel="Yönetici GIS Stüdyosu"
                    title="Onay Kuyruğu, GeoJSON Stüdyosu ve Denetim Kayıtları"
                    description="Soru onay kuyruğu, PostGIS sınır doğrulama ve audit günlükleri burada yönetilecektir."
                  />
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
