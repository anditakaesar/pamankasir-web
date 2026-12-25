"use server";

import { AuthError } from "next-auth";
import { z } from "zod";
import { signIn, signOut } from "@/lib/auth";

export interface LoginFormState {
  error?: string;
}

const loginFormSchema = z.object({
  email: z.email("Format email tidak valid."),
  password: z
    .string()
    .min(1, "Kata sandi wajib diisi.")
    .max(128, "Kata sandi maksimal 128 karakter."),
  rememberMe: z.boolean(),
  callbackUrl: z.string().optional(),
});

function sanitizeCallbackUrl(raw?: string): string {
  if (
    !raw ||
    !raw.startsWith("/") ||
    raw.startsWith("//") ||
    raw.includes("\\") ||
    /[\x00-\x1f\x7f]/.test(raw)
  ) {
    return "/";
  }
  try {
    const parsed = new URL(raw, "http://localhost");
    if (parsed.origin !== "http://localhost") {
      return "/";
    }
    const normalized = `${parsed.pathname}${parsed.search}${parsed.hash}`;
    if (normalized === "/masuk" || normalized.startsWith("/masuk?")) {
      return "/";
    }
    return normalized;
  } catch {
    return "/";
  }
}

export async function loginAction(
  _prevState: LoginFormState,
  formData: FormData,
): Promise<LoginFormState> {
  const parsed = loginFormSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    rememberMe: formData.get("rememberMe") === "on",
    callbackUrl: formData.get("callbackUrl") || undefined,
  });

  if (!parsed.success) {
    const firstError =
      parsed.error.issues[0]?.message ?? "Email atau kata sandi tidak valid.";
    return { error: firstError };
  }

  try {
    await signIn("credentials", {
      email: parsed.data.email,
      password: parsed.data.password,
      rememberMe: parsed.data.rememberMe ? "true" : "false",
      redirectTo: sanitizeCallbackUrl(parsed.data.callbackUrl),
    });
  } catch (error) {
    if (error instanceof AuthError) {
      if (error.type === "CredentialsSignin") {
        if ("code" in error && error.code === "rate_limited") {
          return {
            error:
              "Terlalu banyak percobaan masuk yang gagal. Silakan coba lagi dalam beberapa menit.",
          };
        }
        return { error: "Email atau kata sandi tidak sesuai." };
      }
      return { error: "Terjadi gangguan saat masuk. Silakan coba lagi." };
    }
    throw error;
  }

  return {};
}

export async function logoutAction(): Promise<void> {
  await signOut({ redirectTo: "/masuk" });
}
