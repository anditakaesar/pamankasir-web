"use client";

import { AlertCircle, Eye, EyeOff, Lock, Mail } from "lucide-react";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { loginAction, type LoginFormState } from "@/lib/actions/auth-actions";

const initialState: LoginFormState = {};

export function LoginForm({ callbackUrl }: { callbackUrl?: string }) {
  const [state, formAction, isPending] = useActionState(
    loginAction,
    initialState,
  );
  const [showPassword, setShowPassword] = useState(false);

  return (
    <form action={formAction} className="flex flex-col gap-5">
      {callbackUrl ? (
        <input type="hidden" name="callbackUrl" value={callbackUrl} />
      ) : null}

      {state.error ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-danger/25 bg-danger-bg px-3.5 py-3 text-sm font-medium text-danger"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{state.error}</span>
        </div>
      ) : null}

      <Input
        id="email"
        name="email"
        type="email"
        label="Email"
        autoComplete="email"
        required
        placeholder="kasir@kopidanco.id"
        leadingIcon={<Mail className="size-4" />}
        disabled={isPending}
      />

      <Input
        id="password"
        name="password"
        type={showPassword ? "text" : "password"}
        label="Kata Sandi"
        autoComplete="current-password"
        required
        placeholder="••••••••••••"
        leadingIcon={<Lock className="size-4" />}
        disabled={isPending}
        trailingSlot={
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={
              showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"
            }
            className="inline-flex size-9 cursor-pointer items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-surface-tonal hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-primary"
          >
            {showPassword ? (
              <EyeOff className="size-4" aria-hidden="true" />
            ) : (
              <Eye className="size-4" aria-hidden="true" />
            )}
          </button>
        }
      />

      <label
        htmlFor="rememberMe"
        className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg text-sm text-ink-secondary select-none"
      >
        <input
          id="rememberMe"
          name="rememberMe"
          type="checkbox"
          defaultChecked
          disabled={isPending}
          className="size-5 cursor-pointer rounded border-border-strong accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        />
        <span>Tetap masuk di perangkat kasir ini</span>
      </label>

      <Button type="submit" size="lg" disabled={isPending} className="w-full">
        {isPending ? "Memproses..." : "Masuk"}
      </Button>

      <p className="text-center text-sm text-ink-muted">
        Butuh akses kasir?{" "}
        <span className="font-medium text-ink-secondary">
          Hubungi Pemilik Toko
        </span>
      </p>
    </form>
  );
}
