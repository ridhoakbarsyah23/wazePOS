import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/shared/utils";

export type SelectProps = React.ComponentProps<"select"> & {
  wrapperClassName?: string;
  leadingIcon?: React.ReactNode;
};

function Select({
  className,
  wrapperClassName,
  leadingIcon,
  children,
  ...props
}: SelectProps) {
  return (
    <div className={cn("relative", wrapperClassName)}>
      {leadingIcon && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand"
        >
          {leadingIcon}
        </span>
      )}
      <select
        data-slot="select"
        className={cn(
          "h-10 w-full cursor-pointer appearance-none rounded-xl border border-line-strong bg-subtle pr-8 text-sm font-semibold text-ink outline-none transition-all duration-150 hover:border-brand/50 focus:border-brand focus:bg-card focus:ring-4 focus:ring-brand-accent/12 disabled:cursor-not-allowed disabled:opacity-50",
          leadingIcon ? "pl-9" : "pl-3.5",
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute right-2.5 top-1/2 size-4 -translate-y-1/2 text-ink-subtle"
      />
    </div>
  );
}

export { Select };
