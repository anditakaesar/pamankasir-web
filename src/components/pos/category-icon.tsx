import { Coffee, Croissant, Leaf, Utensils } from "lucide-react";

export interface CategoryIconProps {
  iconKey: string;
  className?: string;
}

export function CategoryIcon({ iconKey, className }: CategoryIconProps) {
  switch (iconKey.toLowerCase()) {
    case "coffee":
      return <Coffee className={className} aria-hidden="true" />;
    case "leaf":
      return <Leaf className={className} aria-hidden="true" />;
    case "croissant":
      return <Croissant className={className} aria-hidden="true" />;
    default:
      return <Utensils className={className} aria-hidden="true" />;
  }
}
