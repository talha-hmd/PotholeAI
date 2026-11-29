import { cn } from "@/lib/utils";
import * as React from "react";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-9 w-full rounded-[10px] border border-[#e3e7ec] bg-white px-3 py-2 text-sm text-[#111111] shadow-xs transition-shadow placeholder:text-[#6a7282]/70 focus-visible:border-black focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50",
          type === "file" &&
            "p-0 pr-3 italic text-[#6a7282] file:me-3 file:h-full file:border-0 file:border-r file:border-solid file:border-[#e3e7ec] file:bg-transparent file:px-3 file:text-sm file:font-medium file:not-italic file:text-[#111111]",
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

export { Input };
export default Input;
