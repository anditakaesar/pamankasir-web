import type { ReactNode } from "react";
import { cn } from "@/lib/format";

export interface MobileActionBarProps {
  children: ReactNode;
  className?: string;
}

export function MobileActionBar({ children, className }: MobileActionBarProps) {
  return (
    <div className="shrink-0 border-t border-border-subtle bg-surface pb-safe md:hidden">
      <div className={cn("px-4 py-3", className)}>{children}</div>
    </div>
  );
}
