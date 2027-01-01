"use client";

import { forwardRef } from "react";

type GlowInputProps = React.ComponentPropsWithoutRef<"input"> & {
  label?: string;
  as?: "input" | "textarea";
  rows?: number;
};

const inputBase =
  "w-full bg-black/40 border border-[#8a5650] rounded-sm px-4 py-3.5 text-copy text-star-white placeholder:text-dusk outline-none transition-[border-color,background-color] duration-300 hover:border-dusk focus:border-ember focus:bg-[#1a0907]/80 focus-visible:outline-1 focus-visible:outline-ember";

export const GlowInput = forwardRef<HTMLInputElement | HTMLTextAreaElement, GlowInputProps>(
  function GlowInput({ label, as: Tag = "input", className = "", ...props }, ref) {
    return (
      <label className="block">
        {label && (
          <span className="text-copy font-medium mb-2 block">{label}</span>
        )}
        <Tag
          ref={ref as React.Ref<HTMLInputElement & HTMLTextAreaElement>}
          className={`${inputBase} ${Tag === "textarea" ? "min-h-[9rem] resize-y" : ""} ${className}`}
          {...(props as React.ComponentPropsWithoutRef<"input"> & React.ComponentPropsWithoutRef<"textarea">)}
        />
      </label>
    );
  }
);
