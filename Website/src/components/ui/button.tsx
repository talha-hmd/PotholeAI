import * as React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "default" | "destructive" | "outline" | "secondary" | "ghost" | "link";
  size?: "default" | "sm" | "lg" | "icon";
}

const variantMap: Record<NonNullable<ButtonProps["variant"]>, string> = {
  default: "bg-[#111111] text-white shadow-xs hover:bg-[#1f1f1f]",
  destructive: "bg-[#dc2626] text-white shadow-xs hover:bg-[#b91c1c]",
  outline: "border border-[#e3e7ec] bg-white text-[#111111] shadow-xs hover:bg-[#f5f7fa]",
  secondary: "bg-[#f3f4f6] text-[#111111] shadow-xs hover:bg-[#e5e7eb]",
  ghost: "bg-transparent text-[#6a7282] hover:bg-[#f3f4f6] hover:text-[#111111]",
  link: "text-[#111111] underline-offset-4 hover:underline",
};

const sizeMap: Record<NonNullable<ButtonProps["size"]>, string> = {
  default: "h-9 px-4 py-2",
  sm: "h-8 rounded-[10px] px-3 text-xs",
  lg: "h-10 rounded-[12px] px-6",
  icon: "h-9 w-9 p-0",
};

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "default", type = "button", ...props }, ref) => {
    return (
      <button
        type={type}
        ref={ref}
        className={cn(
          "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[10px] text-sm font-medium transition-colors cursor-pointer focus-visible:outline-none disabled:pointer-events-none disabled:opacity-45 [&_svg]:pointer-events-none [&_svg]:shrink-0",
          variantMap[variant],
          sizeMap[size],
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button };
export default Button;
