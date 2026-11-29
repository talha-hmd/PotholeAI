"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface TooltipContextValue {
  open: boolean;
  setOpen: (open: boolean) => void;
}

const TooltipContext = React.createContext<TooltipContextValue>({
  open: false,
  setOpen: () => {},
});

const TooltipProvider: React.FC<{
  children: React.ReactNode;
  delayDuration?: number;
}> = ({ children }) => <>{children}</>;

const Tooltip: React.FC<{
  children: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}> = ({ children, open: controlledOpen, onOpenChange }) => {
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(false);
  const isOpen = controlledOpen !== undefined ? controlledOpen : uncontrolledOpen;

  const setOpen = React.useCallback(
    (next: boolean) => {
      if (controlledOpen === undefined) {
        setUncontrolledOpen(next);
      }
      onOpenChange?.(next);
    },
    [controlledOpen, onOpenChange]
  );

  return (
    <TooltipContext.Provider value={{ open: isOpen, setOpen }}>
      <div className="relative inline-flex items-center">{children}</div>
    </TooltipContext.Provider>
  );
};

const TooltipTrigger = React.forwardRef<
  HTMLElement,
  React.HTMLAttributes<HTMLElement> & { asChild?: boolean }
>(({ children, asChild, onPointerEnter, onPointerLeave, ...props }, _ref) => {
  const { setOpen } = React.useContext(TooltipContext);

  if (asChild && React.isValidElement(children)) {
    return React.cloneElement(children as React.ReactElement<Record<string, unknown>>, {
      onPointerEnter: (e: React.PointerEvent<HTMLElement>) => {
        setOpen(true);
        onPointerEnter?.(e);
      },
      onPointerLeave: (e: React.PointerEvent<HTMLElement>) => {
        setOpen(false);
        onPointerLeave?.(e);
      },
    });
  }

  return (
    <span
      {...props}
      onPointerEnter={(e) => {
        setOpen(true);
        onPointerEnter?.(e);
      }}
      onPointerLeave={(e) => {
        setOpen(false);
        onPointerLeave?.(e);
      }}
    >
      {children}
    </span>
  );
});
TooltipTrigger.displayName = "TooltipTrigger";

const TooltipContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & {
    sideOffset?: number;
    side?: "top" | "right" | "bottom" | "left";
    showArrow?: boolean;
  }
>(({ className, side = "top", children, ...props }, ref) => {
  const { open } = React.useContext(TooltipContext);
  if (!open) return null;

  const positionClass =
    side === "bottom"
      ? "top-full mt-1.5 left-1/2 -translate-x-1/2"
      : side === "right"
        ? "left-full ml-1.5 top-1/2 -translate-y-1/2"
        : side === "left"
          ? "right-full mr-1.5 top-1/2 -translate-y-1/2"
          : "bottom-full mb-1.5 left-1/2 -translate-x-1/2";

  return (
    <div
      ref={ref}
      role="tooltip"
      className={cn(
        "pointer-events-none absolute z-50 whitespace-nowrap rounded-lg border border-[#e5e7eb] bg-[#111111] px-2.5 py-1 text-[11px] font-medium text-white shadow-md",
        positionClass,
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
});
TooltipContent.displayName = "TooltipContent";

export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger };
export default Tooltip;
