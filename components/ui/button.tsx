import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/shared/utils";

const buttonVariants = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-bold transition-all duration-150 outline-none focus-visible:ring-4 focus-visible:ring-brand-accent/20 active:scale-[0.99] disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-brand text-white shadow-[0_2px_10px_rgba(25,135,96,0.24)] hover:bg-brand-hover hover:shadow-[0_4px_14px_rgba(25,135,96,0.28)]",
        destructive:
          "bg-[#b42318] text-white shadow-xs hover:bg-[#912018]",
        outline:
          "border border-line-strong bg-card text-brand-deep hover:border-brand/50 hover:bg-brand-soft/60",
        secondary:
          "border border-brand-soft-border bg-brand-soft text-brand-deep hover:bg-brand-soft/80",
        ghost:
          "text-ink-secondary hover:bg-surface-hover hover:text-brand-deep",
        link:
          "h-auto text-brand underline-offset-4 hover:underline dark:text-brand-deep",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-9 rounded-lg px-3 text-xs",
        lg: "h-11 px-5",
        icon: "size-10",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
