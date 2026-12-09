import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Wrench, AlertCircle, Loader2, Eye, EyeOff, LogIn } from "lucide-react";
import { useAuth } from "@/context/auth/AuthContext";
import { useToast } from "@/context/toast/ToastContext";
import { getDefaultRouteForRole, isMockApiEnabled } from "@/services/auth/sessionHelpers";

export function LoginPage() {
  const isMockApi = isMockApiEnabled();
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage("");

    const cleanUsername = username.trim();
    if (!cleanUsername || !password) {
      setErrorMessage("Username dan password wajib diisi.");
      return;
    }

    setIsSubmitting(true);
    try {
      const loggedInUser = await login({ username: cleanUsername, password });
      toast.success(`Selamat datang, ${loggedInUser.name}!`);
      navigate(getDefaultRouteForRole(loggedInUser.role), {
        replace: true,
      });
    } catch (err) {
      setErrorMessage(
        err?.message || "Gagal masuk. Periksa kembali kredensial Anda.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const fillDemoAccount = (demoUsername) => {
    setUsername(demoUsername);
    setPassword("password123");
    setErrorMessage("");
  };

  return (
    <div className="min-h-screen bg-shell text-on-shell flex items-center justify-center p-4 lg:p-8">
      <main className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 bg-light-surface text-light-on-surface rounded-2xl overflow-hidden shadow-lg border border-shell-surface">
        {/* Left Dark Workshop Hero Panel */}
        <section className="lg:col-span-6 bg-shell text-on-shell p-8 flex flex-col justify-between gap-8">
          <div className="flex flex-col gap-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-accent text-on-accent flex items-center justify-center shrink-0">
                <Wrench className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="font-headline text-lg font-bold text-on-shell leading-tight">
                  Kios Sumber Urip
                </p>
                <p className="text-xs text-shell-muted">
                  Sistem Kasir &amp; Inventaris Bengkel
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <h1 className="font-headline text-2xl sm:text-4xl font-extrabold tracking-tight text-on-shell">
                Kelola Kasir, Stok 3 Cabang, dan Analitik Bengkel dalam Satu
                Layar.
              </h1>
              <p className="text-sm text-shell-muted max-w-prose">
                Dirancang khusus untuk kecepatan transaksi suku cadang &amp;
                jasa servis di Padang Kerta, Jalan Nenas, dan Paye.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-6 border-t border-shell-surface">
            <div className="bg-shell-surface rounded-lg p-3">
              <p className="text-[11px] font-semibold text-shell-muted">
                Cabang Aktif
              </p>
              <p className="font-headline text-base font-bold text-on-shell tabular-nums mt-0.5">
                Multi-Cabang
              </p>
            </div>
            <div className="bg-shell-surface rounded-lg p-3">
              <p className="text-[11px] font-semibold text-shell-muted">
                Diskon Rekanan
              </p>
              <p className="font-headline text-base font-bold text-accent tabular-nums mt-0.5">
                10% Part
              </p>
            </div>
            <div className="bg-shell-surface rounded-lg p-3">
              <p className="text-[11px] font-semibold text-shell-muted">
                Asisten
              </p>
              <p className="font-headline text-base font-bold text-on-shell mt-0.5">
                Siaga POS
              </p>
            </div>
          </div>
        </section>

        {/* Right Clean White Login Form */}
        <section className="lg:col-span-6 bg-light-surface p-8 flex flex-col justify-center gap-6">
          <div>
            <h2 className="font-headline text-2xl font-bold text-light-on-surface">
              Masuk ke Sistem
            </h2>
            <p className="text-sm text-light-on-surface-variant mt-1">
              Akses otomatis disesuaikan dengan peran Anda (Kasir ke POS, Admin
              ke Dasbor).
            </p>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-light-error-container p-3 text-sm text-light-on-error-container"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <span>{errorMessage}</span>
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="flex flex-col gap-4"
            noValidate
          >
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="username"
                className="text-xs font-semibold text-light-on-surface"
              >
                Username
              </label>
              <input
                id="username"
                name="username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Contoh: kasir01 atau admin01"
                className="min-h-11 w-full px-3.5 py-2.5 rounded-lg bg-light-surface border border-light-outline-variant text-sm text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="password"
                className="text-xs font-semibold text-light-on-surface"
              >
                Password
              </label>
              <div className="relative flex items-center">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan password"
                  className="min-h-11 w-full px-3.5 py-2.5 pr-11 rounded-lg bg-light-surface border border-light-outline-variant text-sm text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                />
                <button
                  type="button"
                  aria-label={
                    showPassword
                      ? "Sembunyikan kata sandi"
                      : "Tampilkan kata sandi"
                  }
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 flex min-h-9 min-w-9 items-center justify-center rounded-md text-light-outline hover:text-light-on-surface"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full mt-1 min-h-11 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-light-primary text-light-on-primary text-sm font-semibold hover:bg-light-primary-container transition-colors disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                  <span>Memproses...</span>
                </>
              ) : (
                <>
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  <span>Masuk Sekarang</span>
                </>
              )}
            </button>
          </form>

          {isMockApi && (
            <div className="bg-light-surface-container-low border border-light-outline-variant rounded-xl p-4 flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-light-on-surface">
                  Mode Mock Data Aktif (Tanpa Backend)
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => fillDemoAccount("kasir01")}
                    className="rounded-md border border-light-outline-variant bg-light-surface px-2.5 py-1 text-xs font-semibold text-light-on-surface hover:bg-light-surface-container"
                  >
                    Isi Akun Kasir
                  </button>
                  <button
                    type="button"
                    onClick={() => fillDemoAccount("admin01")}
                    className="rounded-md border border-light-outline-variant bg-light-surface px-2.5 py-1 text-xs font-semibold text-light-on-surface hover:bg-light-surface-container"
                  >
                    Isi Akun Admin
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-light-on-surface-variant">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-semibold">
                    kasir01
                  </span>
                  <span>POS Kasir (/pos)</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full bg-light-primary text-light-on-primary font-semibold">
                    admin01
                  </span>
                  <span>Dasbor (/admin)</span>
                </div>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
