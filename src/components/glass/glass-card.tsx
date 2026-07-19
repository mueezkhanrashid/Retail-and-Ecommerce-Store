import * as React from "react";
import { cn } from "@/lib/utils";

type GlassLevel = 1 | 2 | 3;

export interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Glass intensity level. 1=subtle bg, 2=cards (default), 3=focus/modal */
  level?: GlassLevel;
  /** Enable hover lift + glow */
  hover?: boolean;
  as?: React.ElementType;
}

const levelClass: Record<GlassLevel, string> = {
  1: "glass-1",
  2: "glass-2",
  3: "glass-3",
};

/**
 * GlassCard — reusable glass container supporting the 3 strict glass levels.
 * Hover lift + subtle glow via `hover`.
 */
export const GlassCard = React.forwardRef<HTMLDivElement, GlassCardProps>(
  ({ className, level = 2, hover = false, as: Comp = "div", ...props }, ref) => {
    return (
      <Comp
        ref={ref}
        className={cn(
          levelClass[level],
          "rounded-2xl",
          hover && "glass-hover",
          className
        )}
        {...props}
      />
    );
  }
);
GlassCard.displayName = "GlassCard";

export function GlassCardHeader({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("flex flex-col gap-1 p-5 sm:p-6", className)} {...p} />;
}
export function GlassCardTitle({ className, ...p }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h3 className={cn("text-lg font-semibold leading-tight tracking-tight", className)} {...p} />;
}
export function GlassCardDescription({ className, ...p }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn("text-sm text-muted-foreground", className)} {...p} />;
}
export function GlassCardContent({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("p-5 pt-0 sm:p-6 sm:pt-0", className)} {...p} />;
}
export function GlassCardFooter({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("flex items-center gap-3 p-5 pt-0 sm:p-6 sm:pt-0", className)} {...p} />;
}
