"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface ToggleProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  pressed?: boolean;
  onPressedChange?: (pressed: boolean) => void;
  variant?: "default" | "outline";
  size?: "default" | "sm" | "lg";
}

const Toggle = React.forwardRef<HTMLButtonElement, ToggleProps>(
  (
    {
      className,
      pressed = false,
      onPressedChange,
      variant = "default",
      size = "default",
      onClick,
      type = "button",
      ...props
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        type={type}
        aria-pressed={pressed}
        data-state={pressed ? "on" : "off"}
        onClick={(e) => {
          onClick?.(e);
          if (!e.defaultPrevented) {
            onPressedChange?.(!pressed);
          }
        }}
        className={cn(
          "inline-flex items-center justify-center rounded-[10px] text-sm font-medium transition-colors cursor-pointer focus-visible:outline-none disabled:pointer-events-none disabled:opacity-45",
          variant === "outline"
            ? "border border-[#e3e7ec] bg-white hover:bg-[#f5f7fa]"
            : "bg-transparent hover:bg-[#f3f4f6]",
          pressed && "bg-[#111111] text-white border-[#111111] hover:bg-[#1f1f1f]",
          size === "sm" ? "h-9 px-3" : size === "lg" ? "h-11 px-5" : "h-10 px-3.5",
          className
        )}
        {...props}
      />
    );
  }
);

Toggle.displayName = "Toggle";

export { Toggle };
export default Toggle;
