"use client";

import { useEffect, useRef } from "react";
import type { Career } from "@/lib/cosmos/career";
import { startCosmos } from "@/lib/cosmos/engine";

export function Cosmos({ career }: { career: Career }) {
  const stage = useRef<HTMLDivElement>(null);

  useEffect(() => startCosmos(stage.current!, career), [career]);

  return (
    <div ref={stage} className="cosmos" aria-hidden>
      <div data-plain-star />
      <div data-plain-body />
      <canvas />
      <div data-probe />
    </div>
  );
}
