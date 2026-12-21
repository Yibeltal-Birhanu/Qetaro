import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * tailwind-merge only knows the default Tailwind type scale. Our custom size
 * tokens (text-micro, text-ui, text-lead, text-title) would otherwise be
 * classified as *colors* and silently evict, or be evicted by, any real color
 * class in the same cn() call (e.g. buttonClass dropped text-on-brand under
 * text-lead, rendering ink text on a teal fill). Register them as font sizes.
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [
        {
          text: ["micro", "ui", "lead", "title"],
        },
      ],
    },
  },
});

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
