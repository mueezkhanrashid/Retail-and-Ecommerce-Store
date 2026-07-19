"use client";

import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

const glassButtonVariants = cva(
  "group/btn relative overflow-hidden inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 active:scale-[0.97] [&_svg]:size-4 [&_svg]:shrink-0 select-none",
  {
    variants: {
      variant: {
        // Solid glow glass — now a gradient with a moving shine sweep
        primary:
          "bg-gradient-to-br from-primary to-secondary text-primary-foreground shadow-glow-sm hover:-translate-y-0.5 hover:shadow-glow border border-white/15",
        // Outlined glass
        secondary:
          "glass-2 text-foreground hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-glass",
        // Ghost
        ghost:
          "text-foreground/80 hover:bg-white/10 hover:text-foreground",
        destructive:
          "bg-gradient-to-br from-destructive to-[hsl(0_72%_48%)] text-destructive-foreground hover:-translate-y-0.5 hover:shadow-[0_0_22px_-6px_hsl(0_72%_58%/0.6)] border border-white/15",
        success:
          "bg-gradient-to-br from-success to-[hsl(152_60%_40%)] text-success-foreground hover:-translate-y-0.5 hover:shadow-[0_0_22px_-6px_hsl(152_60%_48%/0.6)] border border-white/15",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        sm: "h-9 px-3 text-xs",
        md: "h-11 px-5", // >=44px tap target
        lg: "h-12 px-7 text-base",
        icon: "h-11 w-11",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  }
);

export interface GlassButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof glassButtonVariants> {
  asChild?: boolean;
  loading?: boolean;
}

export const GlassButton = React.forwardRef<HTMLButtonElement, GlassButtonProps>(
  ({ className, variant, size, asChild = false, loading = false, children, disabled, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    const showShine = variant === "primary" || variant === "destructive" || variant === "success" || !variant;
    return (
      <Comp
        ref={ref}
        className={cn(glassButtonVariants({ variant, size, className }))}
        disabled={disabled || loading}
        {...props}
      >
        {showShine && !asChild && (
          <span
            aria-hidden
            className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 group-hover/btn:translate-x-full"
          />
        )}
        {loading ? (
          <>
            <Loader2 className="animate-spin" />
            {children}
          </>
        ) : (
          children
        )}
      </Comp>
    );
  }
);
GlassButton.displayName = "GlassButton";

export { glassButtonVariants };
