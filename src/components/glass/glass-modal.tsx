"use client";

import * as React from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface GlassModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  description?: string;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
  size?: "sm" | "md" | "lg" | "xl";
}

const sizeMap = {
  sm: "max-w-sm",
  md: "max-w-lg",
  lg: "max-w-2xl",
  xl: "max-w-4xl",
};

/**
 * GlassModal — strong-blur (level 3) centered focus UI.
 * Handles Escape + click-outside via Radix Dialog.
 */
export function GlassModal({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  className,
  size = "md",
}: GlassModalProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/50 p-4 backdrop-blur-sm data-[state=open]:animate-fade-in">
          <Dialog.Content
            onOpenAutoFocus={(e) => e.preventDefault()}
            className={cn(
              // Centering is handled by the grid overlay (flex/grid), NOT by a
              // transform — so the fade-in animation's transform can't offset it.
              "glass-3 relative z-50 my-auto w-full rounded-2xl p-6",
              "data-[state=open]:animate-scale-in focus:outline-none max-h-[calc(100dvh-2rem)] overflow-y-auto",
              sizeMap[size],
              className
            )}
          >
          {(title || description) && (
            <div className="mb-4 flex flex-col gap-1 pr-8">
              {title && (
                <Dialog.Title className="text-lg font-semibold tracking-tight">{title}</Dialog.Title>
              )}
              {description && (
                <Dialog.Description className="text-sm text-muted-foreground">
                  {description}
                </Dialog.Description>
              )}
            </div>
          )}
          <Dialog.Close
            className="absolute right-4 top-4 rounded-lg p-1.5 text-muted-foreground transition hover:bg-white/10 hover:text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            aria-label="Close"
          >
            <X className="size-4" />
          </Dialog.Close>
          <div>{children}</div>
          {footer && <div className="mt-6 flex items-center justify-end gap-3">{footer}</div>}
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
