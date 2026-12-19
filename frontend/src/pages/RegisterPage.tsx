import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertCircle, UserPlus } from "lucide-react";
import { ApiError, authApi } from "../lib/api";
import { useThemeStore } from "../stores/themeStore";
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

function validateClientPassword(value: string): string | null {
  if (value.length < 8) return "Parola en az 8 karakter olmalıdır.";
  if (!/[A-ZÇĞİÖŞÜ]/.test(value)) return "Parola en az bir büyük harf içermelidir.";
  if (!/[a-zçğıöşü]/.test(value)) return "Parola en az bir küçük harf içermelidir.";
  if (!/\d/.test(value)) return "Parola en az bir rakam içermelidir.";
  return null;
}

export function RegisterPage() {
  const navigate = useNavigate();
  const theme = useThemeStore((state) => state.theme);
  const pushToast = useToastStore((state) => state.pushToast);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);

    const cleanedName = fullName.trim();
    if (cleanedName.length < 2) {
      setErrorMessage("Ad soyad en az 2 karakter olmalıdır.");
      return;
    }

    const passwordError = validateClientPassword(password);
    if (passwordError) {
      setErrorMessage(passwordError);
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await authApi.register({
        full_name: cleanedName,
        email: email.trim(),
        password,
        preferred_theme: theme,
      });
      pushToast({
        title: "Hesabınız oluşturuldu",
        description: `Hoş geldiniz, ${response.user.full_name}.`,
        tone: "success",
      });
      navigate("/", { replace: true });
    } catch (error: unknown) {
      if (error instanceof ApiError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage("Kayıt işlemi sırasında beklenmeyen bir hata oluştu.");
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
            Yeni Okur Kaydı
          </p>
          <CardTitle>KronoHarita Hesabı Oluştur</CardTitle>
          <CardDescription>
            Tarihsel notlarınızı saklamak ve adaptif quiz geçmişinizi takip etmek için kaydolun.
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
              <label
                htmlFor="register-fullname"
                className="block text-xs font-medium text-ink-secondary"
              >
                Ad Soyad
              </label>
              <input
                id="register-fullname"
                type="text"
                autoComplete="name"
                required
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                placeholder="Örn. Ayşe Yılmaz"
                className="h-10 w-full rounded-archival border border-hairline bg-canvas px-3 text-sm text-ink-primary placeholder:text-ink-muted focus:border-accent-navy focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="register-email"
                className="block text-xs font-medium text-ink-secondary"
              >
                E-posta Adresi
              </label>
              <input
                id="register-email"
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
                htmlFor="register-password"
                className="block text-xs font-medium text-ink-secondary"
              >
                Parola
              </label>
              <input
                id="register-password"
                type="password"
                autoComplete="new-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="En az 8 karakter, büyük/küçük harf ve rakam"
                className="h-10 w-full rounded-archival border border-hairline bg-canvas px-3 text-sm text-ink-primary placeholder:text-ink-muted focus:border-accent-navy focus:outline-none"
              />
              <p className="text-[11px] text-ink-muted">
                Güvenlik politikası: En az 8 karakter, bir büyük harf, bir küçük harf ve bir rakam.
              </p>
            </div>

            <Button
              type="submit"
              variant="primary"
              className="w-full"
              isLoading={isSubmitting}
              leftIcon={<UserPlus className="h-4 w-4" strokeWidth={1.5} />}
            >
              Hesap Oluştur
            </Button>
          </form>
        </CardContent>

        <CardFooter className="justify-center text-xs text-ink-secondary">
          <span>Zaten hesabınız var mı?</span>
          <Link to="/giris" className="font-medium text-accent-navy hover:underline">
            Giriş Yap
          </Link>
        </CardFooter>
      </Card>
    </div>
  );
}

export default RegisterPage;
