import Image from "next/image";

import { cn } from "@/lib/utils";

/**
 * X's logo, switching between the black and white artwork with the color scheme.
 * `inverted` is for placing it on a `bg-primary` surface, whose contrast is the
 * opposite of the page background. Decorative (`alt=""`): the button carries the label.
 */
export function XLogo({ inverted = false, className }: { inverted?: boolean; className?: string }) {
  const size = { width: 14, height: 14 };
  return (
    <>
      <Image
        src="/brands/x-logo-black.png"
        alt=""
        {...size}
        className={cn("h-3.5 w-auto shrink-0", inverted ? "hidden dark:block" : "dark:hidden", className)}
      />
      <Image
        src="/brands/x-logo-white.png"
        alt=""
        {...size}
        className={cn("h-3.5 w-auto shrink-0", inverted ? "dark:hidden" : "hidden dark:block", className)}
      />
    </>
  );
}
