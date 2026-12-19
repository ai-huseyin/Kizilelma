import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AlertCircle, LogIn } from "lucide-react";
import { ApiError, authApi } from "../lib/api";
import { useToastStore } from "../stores/toastStore";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "../components/ui";

interface LocationState {
  from?: string;
}

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const pushToast = useToastStore((state) => state.pushToast);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const state = location.state as LocationState | null;
  const redirectPath = state?.from && state.from.startsWith("/") ? state.from : "/";

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);

    if (!email.trim() || !password) {
      setErrorMessage("Lütfen e-posta adresinizi ve parolanızı girin.");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await authApi.login({
        email: email.trim(),
        password,
      });
      pushToast({
        title: `Hoş geldiniz, ${response.user.full_name}`,
        description: "Oturumunuz güvenli biçimde açıldı.",
        tone: "success",
      });
      navigate(redirectPath, { replace: true });
    } catch (error: unknown) {
      if (error instanceof ApiError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage("Giriş sırasında beklenmeyen bir hata oluştu.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-md flex-col py-8">
      <Card>
        <CardHeader>
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-accent-crimson">
            Arşiv Hesabı
          </p>
          <CardTitle>KronoHarita&apos;ya Giriş</CardTitle>
          <CardDescription>
            Çalışma defterinize, quiz analizlerinize ve rol panellerinize erişmek için oturum
            açın.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4" noValidate>
            {errorMessage ? (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-archival border border-accent-danger/40 bg-accent-danger/10 px-3 py-2.5 text-xs text-accent-danger"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
                <span>{errorMessage}</span>
              </div>
            ) : null}

            <div className="space-y-1.5">
              <label htmlFor="login-email" className="block text-xs font-medium text-ink-secondary">
                E-posta Adresi
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="ornek@kronoharita.org"
                className="h-10 w-full rounded-archival border border-hairline bg-canvas px-3 text-sm text-ink-primary placeholder:text-ink-muted focus:border-accent-navy focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="login-password"
                className="block text-xs font-medium text-ink-secondary"
              >
                Parola
              </label>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="En az 8 karakter"
                className="h-10 w-full rounded-archival border border-hairline bg-canvas px-3 text-sm text-ink-primary placeholder:text-ink-muted focus:border-accent-navy focus:outline-none"
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              className="w-full"
              isLoading={isSubmitting}
              leftIcon={<LogIn className="h-4 w-4" strokeWidth={1.5} />}
            >
              Giriş Yap
            </Button>
          </form>
        </CardContent>

        <CardFooter className="justify-center text-xs text-ink-secondary">
          <span>Henüz hesabınız yok mu?</span>
          <Link to="/kayit" className="font-medium text-accent-navy hover:underline">
            Kayıt Ol
          </Link>
        </CardFooter>
      </Card>
    </div>
  );
}

export default LoginPage;
