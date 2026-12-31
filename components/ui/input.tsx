import * as React from "react";
import { cn } from "@/shared/utils";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      data-slot="input"
      type={type}
      className={cn(
        "flex h-10 w-full rounded-xl border border-line-strong bg-subtle px-3.5 text-sm text-ink outline-none transition-all duration-150 placeholder:text-ink-subtle hover:border-brand/50 focus:border-brand focus:bg-card focus:ring-4 focus:ring-brand-accent/12 disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
