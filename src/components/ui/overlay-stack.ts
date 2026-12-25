const openStack: symbol[] = [];
let scrollLockCount = 0;
let previousOverflow = "";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(", ");

export function pushOverlay(id: symbol): void {
  if (!openStack.includes(id)) {
    openStack.push(id);
  }
  if (typeof document !== "undefined") {
    if (scrollLockCount === 0) {
      previousOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
    }
    scrollLockCount += 1;
  }
}

export function popOverlay(id: symbol): void {
  const index = openStack.indexOf(id);
  if (index !== -1) {
    openStack.splice(index, 1);
  }
  if (typeof document !== "undefined" && scrollLockCount > 0) {
    scrollLockCount -= 1;
    if (scrollLockCount === 0) {
      document.body.style.overflow = previousOverflow;
      previousOverflow = "";
    }
  }
}

export function isTopOverlay(id: symbol): boolean {
  return openStack.length > 0 && openStack[openStack.length - 1] === id;
}

export function trapFocusInContainer(
  e: KeyboardEvent,
  container: HTMLElement | null,
): void {
  if (e.key !== "Tab" || !container) return;

  const focusables = Array.from(
    container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
  ).filter((el) => el.offsetParent !== null || el === document.activeElement);

  if (focusables.length === 0) {
    e.preventDefault();
    container.focus();
    return;
  }

  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  const active = document.activeElement as HTMLElement | null;

  if (e.shiftKey) {
    if (!active || active === first || !container.contains(active)) {
      e.preventDefault();
      last.focus();
    }
  } else if (!active || active === last || !container.contains(active)) {
    e.preventDefault();
    first.focus();
  }
}

export function focusInitialOverlayElement(
  container: HTMLElement | null,
): void {
  if (!container) return;
  const active = document.activeElement as HTMLElement | null;
  if (active && container.contains(active)) return;

  const first = container.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
  if (first) {
    first.focus();
  } else {
    container.focus();
  }
}
