"use client";

import { useCallback, useSyncExternalStore } from "react";

export const MOBILE_MEDIA_QUERY = "(max-width: 767.98px)";
export const DESKTOP_MEDIA_QUERY = "(min-width: 1024px)";

function getServerSnapshot(): boolean {
  return false;
}

export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      if (typeof window === "undefined" || !window.matchMedia) {
        return () => {};
      }
      const mediaQueryList = window.matchMedia(query);
      if (typeof mediaQueryList.addEventListener === "function") {
        mediaQueryList.addEventListener("change", onStoreChange);
        return () => {
          mediaQueryList.removeEventListener("change", onStoreChange);
        };
      }
      mediaQueryList.addListener(onStoreChange);
      return () => {
        mediaQueryList.removeListener(onStoreChange);
      };
    },
    [query],
  );

  const getSnapshot = useCallback(() => {
    if (typeof window === "undefined" || !window.matchMedia) {
      return false;
    }
    return window.matchMedia(query).matches;
  }, [query]);

  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function useIsMobile(): boolean {
  return useMediaQuery(MOBILE_MEDIA_QUERY);
}

export function useIsDesktop(): boolean {
  return useMediaQuery(DESKTOP_MEDIA_QUERY);
}
