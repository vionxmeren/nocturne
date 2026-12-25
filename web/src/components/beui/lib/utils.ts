// Vendored from beUI (https://beui.dev/components/motion/action-swap/blur), MIT. Source slug: action-swap-blur. See components/beui/MANIFEST.md.
import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
