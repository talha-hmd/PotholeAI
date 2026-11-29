"use client";

import React from "react";
import { HTMLMotionProps, motion } from "motion/react";

import { cn } from "@/lib/utils";

const placementClasses: Record<"top" | "bottom" | "left" | "right", string> = {
  bottom: "flex-col",
  top: "flex-col-reverse",
  right: "flex-row",
  left: "flex-row-reverse",
};

export interface SpinningCircleProps {
  message?: string;
  /**
   * Position of the message relative to the spinner.
   * @default bottom
   */
  messagePlacement?: "top" | "bottom" | "left" | "right";
  messageClassName?: string;
}

export function SpinningCircle({
  className,
  message,
  messagePlacement = "bottom",
  messageClassName,
  ...props
}: HTMLMotionProps<"div"> & SpinningCircleProps) {
  return (
    <div
      className={cn(
        "flex gap-3 items-center justify-center",
        placementClasses[messagePlacement]
      )}
    >
      <motion.div
        className={cn(
          "h-8 w-8 rounded-full border-[3px] border-white/25 border-t-white",
          className
        )}
        animate={{ rotate: 360 }}
        transition={{
          duration: 0.9,
          repeat: Number.POSITIVE_INFINITY,
          ease: "linear",
        }}
        {...props}
      />
      {message && (
        <div
          className={cn(
            "text-[12px] font-medium tracking-[0.4px] text-white/90",
            messageClassName
          )}
        >
          {message}
        </div>
      )}
    </div>
  );
}

export default SpinningCircle;
