import React, { useState } from 'react';
import { Eye, EyeOff, Loader2, Shield } from 'lucide-react';

interface LoginScreenProps {
  onLogin: (email: string, password: string) => Promise<void>;
  error: string | null;
  submitting: boolean;
}

export function LoginScreen({ onLogin, error, submitting }: LoginScreenProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    await onLogin(email.trim(), password);
  };

  return (
    <div className="flex min-h-dvh w-full items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-gold/30 bg-plum">
            <Shield className="h-6 w-6 text-gold" />
          </div>
          <h1 className="font-display text-3xl font-extrabold tracking-wide text-gold">
            ROYAL X11
          </h1>
          <p className="mt-1.5 text-sm text-ink-muted">Staff Panel Sign In</p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-plum-border bg-plum p-6 shadow-2xl"
        >
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="staff-email" className="text-xs font-medium text-ink-muted">
                Email address
              </label>
              <input
                id="staff-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="staff@royalx11.com"
                className="min-h-[46px] w-full rounded-xl border border-plum-border bg-obsidian px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/40 transition-colors focus:border-royal focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="staff-password" className="text-xs font-medium text-ink-muted">
                Password
              </label>
              <div className="relative">
                <input
                  id="staff-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="min-h-[46px] w-full rounded-xl border border-plum-border bg-obsidian py-2.5 pl-3.5 pr-11 text-sm text-ink placeholder:text-ink-muted/40 transition-colors focus:border-royal focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-ink-muted transition-colors hover:text-ink"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-500/35 bg-red-950/50 px-3.5 py-2.5 text-sm text-red-200"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-1 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-royal to-[#9333ea] px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-royal/25 transition-all hover:brightness-110 active:scale-[0.98] disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Signing in</span>
                </>
              ) : (
                <span>Sign in</span>
              )}
            </button>
          </div>
        </form>

        <p className="mt-5 text-center text-xs text-ink-muted/75">
          Authorized Royal X11 staff accounts only.
        </p>
      </div>
    </div>
  );
}
