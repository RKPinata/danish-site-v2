import type { ReactNode } from "react";

/**
 * Text that turns from light to dark where the star passes behind it.
 * The engine copies the contents to draw both colours (see lib/cosmos/flips.ts),
 * so keep links and anything with an id outside.
 */
export function Flip({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span data-flip="space" className={`flip ${className}`}>
      <span>{children}</span>
    </span>
  );
}
