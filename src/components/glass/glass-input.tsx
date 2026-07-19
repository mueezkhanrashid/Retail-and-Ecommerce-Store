"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface GlassInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  icon?: React.ReactNode;
}

/**
 * GlassInput — glass field with focus glow. Text sits on a solid input surface
 * (no blur behind glyphs) for readability. Clear error states.
 */
export const GlassInput = React.forwardRef<HTMLInputElement, GlassInputProps>(
  ({ className, label, error, hint, icon, id, ...props }, ref) => {
    const inputId = id || React.useId();
    return (
      <div className="flex w-full flex-col gap-1.5">
        {label && (
          <label htmlFor={inputId} className="text-sm font-medium text-foreground/90">
            {label}
          </label>
        )}
        <div className="relative">
          {icon && (
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground [&_svg]:size-4">
              {icon}
            </span>
          )}
          <input
            id={inputId}
            ref={ref}
            aria-invalid={!!error}
            className={cn(
              "glass-input-surface h-11 w-full rounded-xl px-3.5 text-sm text-foreground placeholder:text-muted-foreground",
              "transition-all duration-200 outline-none",
              "focus:border-primary/60 focus:shadow-glow-sm focus:ring-2 focus:ring-primary/30",
              icon && "pl-9",
              error && "border-destructive/70 focus:border-destructive focus:ring-destructive/30",
              className
            )}
            {...props}
          />
        </div>
        {error ? (
          <p className="text-xs font-medium text-destructive">{error}</p>
        ) : hint ? (
          <p className="text-xs text-muted-foreground">{hint}</p>
        ) : null}
      </div>
    );
  }
);
GlassInput.displayName = "GlassInput";

/** Glass textarea variant sharing the same surface. */
export const GlassTextarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: string; error?: string; hint?: string }
>(({ className, label, error, hint, id, ...props }, ref) => {
  const inputId = id || React.useId();
  return (
    <div className="flex w-full flex-col gap-1.5">
      {label && (
        <label htmlFor={inputId} className="text-sm font-medium text-foreground/90">
          {label}
        </label>
      )}
      <textarea
        id={inputId}
        ref={ref}
        className={cn(
          "glass-input-surface min-h-[90px] w-full rounded-xl p-3.5 text-sm text-foreground placeholder:text-muted-foreground",
          "transition-all duration-200 outline-none resize-y",
          "focus:border-primary/60 focus:shadow-glow-sm focus:ring-2 focus:ring-primary/30",
          error && "border-destructive/70 focus:ring-destructive/30",
          className
        )}
        {...props}
      />
      {error ? <p className="text-xs font-medium text-destructive">{error}</p> : hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
});
GlassTextarea.displayName = "GlassTextarea";

/** Glass select sharing the same surface. */
export const GlassSelect = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement> & { label?: string; error?: string }
>(({ className, label, error, id, children, ...props }, ref) => {
  const inputId = id || React.useId();
  return (
    <div className="flex w-full flex-col gap-1.5">
      {label && (
        <label htmlFor={inputId} className="text-sm font-medium text-foreground/90">
          {label}
        </label>
      )}
      <select
        id={inputId}
        ref={ref}
        className={cn(
          "glass-input-surface h-11 w-full rounded-xl px-3 text-sm text-foreground outline-none",
          "transition-all duration-200 focus:border-primary/60 focus:ring-2 focus:ring-primary/30",
          "[&>option]:bg-background [&>option]:text-foreground",
          className
        )}
        {...props}
      >
        {children}
      </select>
      {error && <p className="text-xs font-medium text-destructive">{error}</p>}
    </div>
  );
});
GlassSelect.displayName = "GlassSelect";
