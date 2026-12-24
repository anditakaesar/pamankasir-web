"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

export function DesktopSettingsRedirect() {
  const router = useRouter();

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mediaQuery = window.matchMedia("(min-width: 768px)");

    const maybeRedirect = () => {
      if (mediaQuery.matches) {
        router.replace("/pengaturan/profil-toko");
      }
    };

    maybeRedirect();
    mediaQuery.addEventListener("change", maybeRedirect);
    return () => mediaQuery.removeEventListener("change", maybeRedirect);
  }, [router]);

  return null;
}
