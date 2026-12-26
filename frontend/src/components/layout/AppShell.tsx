import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  BookOpen,
  Bookmark,
  Compass,
  GitBranch,
  GraduationCap,
  Landmark,
  LogIn,
  LogOut,
  Map as MapIcon,
  Moon,
  Search,
  ShieldCheck,
  Sun,
  User as UserIcon,
} from "lucide-react";
import { authApi } from "../../lib/api";
import { cn } from "../../lib/cn";
import {
  initCapacitorBridge,
  registerBackOverlayHandler,
  syncNativeThemeChrome,
} from "../../platform/capacitorBridge";
import { useAuthStore } from "../../stores/authStore";
import { useThemeStore } from "../../stores/themeStore";
import { useToastStore } from "../../stores/toastStore";
import { CommandSearchModal } from "../search/CommandSearchModal";
import { ToastViewport } from "../ui";

interface AppShellProps {
  children: ReactNode;
}

interface NavItem {
  to: string;
  label: string;
  shortLabel: string;
  icon: ReactNode;
  end?: boolean;
}

const PRIMARY_NAV_ITEMS: readonly NavItem[] = [
  {
    to: "/",
    label: "Atlas",
    shortLabel: "Atlas",
    icon: <MapIcon className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />,
    end: true,
  },
  {
    to: "/neden-sonuc",
    label: "Neden–Sonuç",
    shortLabel: "Bağlam",
    icon: <GitBranch className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />,
  },
  {
    to: "/storymaps",
    label: "StoryMaps",
    shortLabel: "Anlatı",
    icon: <BookOpen className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />,
  },
  {
    to: "/quiz",
    label: "Quiz",
    shortLabel: "Quiz",
    icon: <GraduationCap className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />,
  },
  {
    to: "/defter",
    label: "Defter",
    shortLabel: "Defter",
    icon: <Bookmark className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />,
  },
];

export function AppShell({ children }: AppShellProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const isMapFullBleed = location.pathname === "/";

  const theme = useThemeStore((state) => state.theme);
  const toggleTheme = useThemeStore((state) => state.toggleTheme);
  const user = useAuthStore((state) => state.user);
  const pushToast = useToastStore((state) => state.pushToast);

  useEffect(() => {
    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
    };

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, []);

  // Network status notifications for offline PWA mode
  useEffect(() => {
    const handleOffline = () => {
      pushToast({
        title: "Çevrimdışı moda geçildi",
        description: "İndirilmiş atlas verileriyle görüntülemeye devam edebilirsiniz.",
        tone: "info",
      });
    };
    const handleOnline = () => {
      pushToast({
        title: "Bağlantı yeniden kuruldu",
        description: "Canlı sunucu verileriyle senkronizasyon aktif.",
        tone: "success",
      });
    };

    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);
    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, [pushToast]);

  // Capacitor Android back-stack, SplashScreen & StatusBar integration
  useEffect(() => {
    return initCapacitorBridge({
      getCurrentPath: () => window.location.pathname,
      navigateBack: () => navigate(-1),
      onExitPrompt: () => {
        pushToast({
          title: "Çıkmak için tekrar dokunun",
          description: "Uygulamayı kapatmak için geri tuşuna tekrar basın.",
          tone: "info",
        });
      },
    });
  }, [navigate, pushToast]);

  useEffect(() => {
    void syncNativeThemeChrome(theme);
  }, [theme]);

  useEffect(() => {
    if (!isSearchOpen) return;
    return registerBackOverlayHandler(() => {
      setIsSearchOpen(false);
      return true;
    });
  }, [isSearchOpen]);

  const handleLogout = async () => {
    await authApi.logout();
    pushToast({
      title: "Oturum kapatıldı",
      description: "Ziyaretçi görünümüne geçildi.",
      tone: "info",
    });
    navigate("/");
  };

  const rolePanelLink =
    user?.role === "admin"
      ? {
          to: "/yonetim",
          label: "Yönetim",
          icon: <ShieldCheck className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />,
        }
      : user?.role === "teacher"
        ? {
            to: "/ogretmen",
            label: "Öğretmen",
            icon: <Landmark className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />,
          }
        : null;

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink-primary">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-archival focus:bg-accent-crimson focus:px-3 focus:py-2 focus:text-sm focus:text-elevated"
      >
        Ana içeriğe atla
      </a>

      {/* Üst Yüzer Bar (Masaüstü & Mobil Başlık) */}
      <header className="sticky top-0 z-30 border-b border-hairline bg-elevated/95 pt-safe">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 pl-safe pr-safe">
          <div className="flex items-center gap-5">
            <Link
              to="/"
              className="inline-flex items-center gap-2 text-ink-primary hover:opacity-90"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-archival border border-accent-brass/40 bg-surface text-accent-crimson">
                <Compass className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              </span>
              <span className="font-serif text-xl font-semibold tracking-tight">
                KronoHarita
              </span>
            </Link>

            <nav
              aria-label="Ana navigasyon"
              className="hidden items-center gap-1 md:flex"
            >
              {PRIMARY_NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      "inline-flex items-center gap-1.5 rounded-archival px-2.5 py-1.5 text-sm font-medium transition-colors duration-fast ease-archival",
                      isActive
                        ? "bg-surface text-accent-crimson border border-hairline"
                        : "text-ink-secondary hover:bg-surface/60 hover:text-ink-primary border border-transparent",
                    )
                  }
                >
                  {item.icon}
                  <span>{item.label}</span>
                </NavLink>
              ))}

              {rolePanelLink ? (
                <NavLink
                  to={rolePanelLink.to}
                  className={({ isActive }) =>
                    cn(
                      "inline-flex items-center gap-1.5 rounded-archival px-2.5 py-1.5 text-sm font-medium transition-colors duration-fast ease-archival",
                      isActive
                        ? "bg-surface text-accent-brass border border-accent-brass/40"
                        : "text-ink-secondary hover:bg-surface/60 hover:text-ink-primary border border-transparent",
                    )
                  }
                >
                  {rolePanelLink.icon}
                  <span>{rolePanelLink.label}</span>
                </NavLink>
              ) : null}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsSearchOpen(true)}
              aria-label="Küresel aramayı aç (Ctrl+K veya Cmd+K)"
              className="inline-flex h-9 items-center gap-2 rounded-archival border border-hairline bg-surface/70 px-2.5 text-xs text-ink-secondary transition-colors duration-fast hover:border-hairline-strong hover:text-ink-primary"
            >
              <Search className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              <span className="hidden sm:inline">Arşivde ara</span>
              <kbd className="hidden rounded-archival border border-hairline bg-elevated px-1.5 py-0.5 font-mono text-[10px] text-ink-muted sm:inline">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                theme === "light"
                  ? "Gece Gözlemevi karanlık temasına geç"
                  : "Parşömen ve Mürekkep aydınlık temasına geç"
              }
              aria-pressed={theme === "dark"}
              className="inline-flex h-9 w-9 items-center justify-center rounded-archival border border-hairline bg-elevated text-ink-secondary transition-colors duration-fast hover:bg-surface hover:text-ink-primary"
            >
              {theme === "light" ? (
                <Moon className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              ) : (
                <Sun className="h-4 w-4 text-accent-brass" strokeWidth={1.5} aria-hidden="true" />
              )}
            </button>

            {user ? (
              <div className="flex items-center gap-2">
                <Link
                  to="/profil"
                  aria-label="Profilim ve çalışma özeti"
                  className="inline-flex h-9 items-center gap-1.5 rounded-archival border border-hairline bg-surface/70 px-2.5 text-xs font-medium text-ink-primary transition-colors duration-fast hover:border-accent-brass/50 hover:bg-surface"
                >
                  <UserIcon className="h-3.5 w-3.5 text-accent-brass" strokeWidth={1.5} aria-hidden="true" />
                  <span className="hidden lg:inline">{user.full_name}</span>
                  <span className="lg:hidden">Profil</span>
                </Link>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  aria-label="Oturumu kapat"
                  className="inline-flex h-9 items-center gap-1.5 rounded-archival border border-hairline bg-elevated px-2.5 text-xs font-medium text-ink-secondary transition-colors duration-fast hover:bg-surface hover:text-ink-primary"
                >
                  <LogOut className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  <span className="hidden sm:inline">Çıkış</span>
                </button>
              </div>
            ) : (
              <Link
                to="/giris"
                className="inline-flex h-9 items-center gap-1.5 rounded-archival border border-accent-crimson bg-accent-crimson px-3 text-xs font-medium text-elevated transition-colors duration-fast hover:bg-accent-crimson-hover"
              >
                <LogIn className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                <span>Giriş</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Ana İçerik */}
      <main
        id="main-content"
        className={cn(
          "flex-1",
          isMapFullBleed
            ? "relative flex flex-col overflow-hidden pb-14 md:pb-0"
            : "mx-auto w-full max-w-7xl px-4 py-6 pb-24 pl-safe pr-safe md:pb-8",
        )}
      >
        {children}
      </main>

      {/* Mobil / APK Tek Elle Erişilebilir Alt Navigasyon Barı */}
      <nav
        aria-label="Mobil alt navigasyon"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-hairline bg-elevated/95 pb-safe md:hidden"
      >
        <div className="grid grid-cols-5">
          {PRIMARY_NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  "flex flex-col items-center justify-center gap-1 border-t-2 py-2.5 text-[11px] font-medium transition-colors duration-fast",
                  isActive
                    ? "border-accent-crimson text-accent-crimson"
                    : "border-transparent text-ink-secondary hover:text-ink-primary",
                )
              }
            >
              {item.icon}
              <span className="truncate">{item.shortLabel}</span>
            </NavLink>
          ))}
        </div>
      </nav>

      <CommandSearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
      />
      <ToastViewport />
    </div>
  );
}
