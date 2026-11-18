import React, { CSSProperties } from "react";

import { cn } from "@/lib/utils";

export interface ShimmerButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  shimmerColor?: string;
  shimmerSize?: string;
  borderRadius?: string;
  shimmerDuration?: string;
  background?: string;
  className?: string;
  children?: React.ReactNode;
}

const ShimmerButton = React.forwardRef<HTMLButtonElement, ShimmerButtonProps>(
  (
    {
      shimmerColor = "#ffffff",
      shimmerSize = "0.06em",
      shimmerDuration = "3s",
      borderRadius = "12px",
      background = "rgba(17, 17, 17, 1)",
      className,
      children,
      disabled = false,
      type = "button",
      ...props
    },
    ref
  ) => {
    return (
      <button
        type={type}
        disabled={disabled}
        style={
          {
            "--spread": "90deg",
            "--shimmer-color": shimmerColor,
            "--radius": borderRadius,
            "--speed": shimmerDuration,
            "--cut": shimmerSize,
            "--bg": background,
          } as CSSProperties
        }
        className={cn(
          "group relative z-0 inline-flex cursor-pointer items-center justify-center gap-2 overflow-hidden whitespace-nowrap border border-white/10 px-6 py-3 text-white [background:var(--bg)] [border-radius:var(--radius)]",
          "transform-gpu transition-all duration-300 ease-in-out active:translate-y-px",
          "disabled:pointer-events-none disabled:opacity-40 disabled:cursor-not-allowed",
          className
        )}
        ref={ref}
        {...props}
      >
        {/* spark container (only active when not disabled) */}
        {!disabled && (
          <div
            aria-hidden="true"
            className={cn(
              "-z-30 blur-[2px]",
              "pointer-events-none absolute inset-0 overflow-visible [container-type:size]"
            )}
          >
            {/* spark */}
            <div className="absolute inset-0 h-[100cqh] animate-shimmer-slide [aspect-ratio:1] [border-radius:0] [mask:none]">
              {/* spark before */}
              <div className="animate-spin-around absolute -inset-full w-auto rotate-0 [background:conic-gradient(from_calc(270deg-(var(--spread)*0.5)),transparent_0,var(--shimmer-color)_var(--spread),transparent_var(--spread))] [translate:0_0]" />
            </div>
          </div>
        )}

        <span className="relative z-10 inline-flex items-center justify-center gap-2">
          {children}
        </span>

        {/* Highlight */}
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-0 size-full",
            "[border-radius:var(--radius)] text-sm font-medium shadow-[inset_0_-8px_10px_#ffffff1f]",
            "transform-gpu transition-all duration-300 ease-in-out",
            !disabled && "group-hover:shadow-[inset_0_-6px_10px_#ffffff3f]",
            !disabled && "group-active:shadow-[inset_0_-10px_10px_#ffffff3f]"
          )}
        />

        {/* backdrop */}
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute -z-20 [background:var(--bg)] [border-radius:var(--radius)] [inset:var(--cut)]"
          )}
        />
      </button>
    );
  }
);

ShimmerButton.displayName = "ShimmerButton";

export { ShimmerButton };
export default ShimmerButton;
