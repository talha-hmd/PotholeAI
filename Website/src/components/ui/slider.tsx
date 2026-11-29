"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface SliderProps
  extends Omit<
    React.HTMLAttributes<HTMLDivElement>,
    "defaultValue" | "onChange"
  > {
  value?: number[];
  defaultValue?: number[];
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  orientation?: "horizontal" | "vertical";
  onValueChange?: (value: number[]) => void;
}

const Slider = React.forwardRef<HTMLDivElement, SliderProps>(
  (
    {
      className,
      value,
      defaultValue = [0],
      min = 0,
      max = 100,
      step = 1,
      disabled = false,
      orientation = "horizontal",
      onValueChange,
      ...props
    },
    ref
  ) => {
    const trackRef = React.useRef<HTMLDivElement>(null);
    const [internalValue, setInternalValue] = React.useState<number[]>(
      value ?? defaultValue
    );

    React.useEffect(() => {
      if (value !== undefined) {
        setInternalValue(value);
      }
    }, [value]);

    const currentVal = internalValue[0] ?? min;
    const range = Math.max(0.0001, max - min);
    const percent = Math.min(
      100,
      Math.max(0, ((currentVal - min) / range) * 100)
    );

    const updateValueFromClientX = React.useCallback(
      (clientX: number) => {
        if (disabled || !trackRef.current) return;
        const rect = trackRef.current.getBoundingClientRect();
        if (rect.width <= 0) return;
        const ratio = Math.min(
          1,
          Math.max(0, (clientX - rect.left) / rect.width)
        );
        const raw = min + ratio * (max - min);
        const decimals = (step.toString().split(".")[1] || "").length;
        const stepped = Math.round((raw - min) / step) * step + min;
        const clamped = Number(
          Math.min(max, Math.max(min, stepped)).toFixed(decimals)
        );
        const next = [clamped];
        setInternalValue(next);
        onValueChange?.(next);
      },
      [disabled, min, max, step, onValueChange]
    );

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      if (disabled) return;
      e.preventDefault();
      e.stopPropagation();
      updateValueFromClientX(e.clientX);

      const handleMove = (moveEvent: PointerEvent) => {
        updateValueFromClientX(moveEvent.clientX);
      };
      const handleUp = () => {
        window.removeEventListener("pointermove", handleMove);
        window.removeEventListener("pointerup", handleUp);
      };

      window.addEventListener("pointermove", handleMove);
      window.addEventListener("pointerup", handleUp);
    };

    // Keep the 18px circular thumb strictly within [0%, 100%] of the track width so it never clips on the left or right edges
    const thumbLeftCalc = `calc(${percent}% + ${(0.5 - percent / 100) * 18}px)`;

    return (
      <div
        ref={ref}
        data-orientation={orientation}
        data-disabled={disabled ? "" : undefined}
        onPointerDown={handlePointerDown}
        className={cn(
          "relative flex h-7 w-full touch-none select-none items-center cursor-pointer data-[disabled]:opacity-50 data-[disabled]:cursor-not-allowed",
          className
        )}
        {...props}
      >
        {/* Track */}
        <div
          ref={trackRef}
          className="relative h-2 w-full grow overflow-hidden rounded-full bg-[#e5e7eb]"
        >
          {/* Filled Range */}
          <div
            className="absolute left-0 top-0 h-full bg-[#111111] rounded-full"
            style={{ width: `${percent}%` }}
          />
        </div>

        {/* Circular Thumb — moves in 1:1 lockstep with the black range bar and stays within bounds */}
        <div
          role="slider"
          tabIndex={disabled ? -1 : 0}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={currentVal}
          onKeyDown={(e) => {
            if (disabled) return;
            if (e.key === "ArrowRight" || e.key === "ArrowUp") {
              e.preventDefault();
              const decimals = (step.toString().split(".")[1] || "").length;
              const nextVal = Number(
                Math.min(max, currentVal + step).toFixed(decimals)
              );
              setInternalValue([nextVal]);
              onValueChange?.([nextVal]);
            } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
              e.preventDefault();
              const decimals = (step.toString().split(".")[1] || "").length;
              const nextVal = Number(
                Math.max(min, currentVal - step).toFixed(decimals)
              );
              setInternalValue([nextVal]);
              onValueChange?.([nextVal]);
            }
          }}
          style={{ left: thumbLeftCalc }}
          className="pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 block h-[18px] w-[18px] rounded-full border-[2.5px] border-[#111111] bg-white shadow-xs transition-transform active:scale-110 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-black/20"
        />
      </div>
    );
  }
);
Slider.displayName = "Slider";

export { Slider };
export default Slider;
