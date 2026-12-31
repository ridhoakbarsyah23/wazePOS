import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/shared/utils";

const badgeVariants = cva(
  "inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold leading-5 transition-colors",
  {
    variants: {
      variant: {
        default: "border border-brand-soft-border bg-brand-soft text-brand-deep",
        secondary: "border border-line-subtle bg-subtle text-ink-secondary",
        warning: "border border-warning-border bg-warning-soft text-warning",
        destructive: "border border-danger-border bg-danger-soft text-danger",
        outline: "border border-line bg-card text-ink-secondary",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

function Badge({
  className,
  variant,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return (
    <span
      data-slot="badge"
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  );
}

export { Badge, badgeVariants };
