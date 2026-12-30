import type { ReactNode } from "react";
import { Flip } from "./Flip";
import { Icon } from "./Icon";

/** A link to another site. Opens in a new tab, and says so. */
export function OutLink({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  return (
    <a href={href} className={className} target="_blank" rel="noopener noreferrer">
      <Flip>
        {children}
        <Icon name="out" />
      </Flip>
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}
