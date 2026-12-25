"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

export function DesktopSettingsRedirect({
  targetHref,
}: {
  targetHref: string | null;
}) {
  const router = useRouter();

  useEffect(() => {
    if (!targetHref) return;
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mediaQuery = window.matchMedia("(min-width: 768px)");

    const maybeRedirect = () => {
      if (mediaQuery.matches) {
        router.replace(targetHref);
      }
    };

    maybeRedirect();
    mediaQuery.addEventListener("change", maybeRedirect);
    return () => mediaQuery.removeEventListener("change", maybeRedirect);
  }, [router, targetHref]);

  return null;
}
