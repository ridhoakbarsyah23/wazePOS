import * as React from "react";
import Link from "next/link";
import { cn } from "@/shared/utils";

const containerWidths = {
  narrow: "max-w-[1060px]",
  default: "max-w-[1260px]",
  wide: "max-w-[1460px]",
} as const;

export function PageContainer({
  size = "default",
  className,
  children,
}: {
  size?: keyof typeof containerWidths;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "mx-auto w-full flex-1 px-4 py-6 sm:px-6 sm:py-7 lg:px-8 animate-page-enter",
        containerWidths[size],
        className,
      )}
    >
      {children}
    </div>
  );
}

export function PageHeader({
  icon,
  kicker,
  title,
  description,
  badges,
  actions,
  className,
}: {
  icon?: React.ReactNode;
  kicker?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  badges?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <header
      className={cn(
        "flex flex-col gap-4 pb-2 sm:flex-row sm:items-end sm:justify-between",
        className,
      )}
    >
      <div className="flex min-w-0 items-start gap-3.5">
        {icon && (
          <span
            aria-hidden="true"
            className="mt-1 grid size-11 shrink-0 place-items-center rounded-2xl border border-brand-soft-border bg-card text-brand shadow-[var(--shadow-card)]"
          >
            {icon}
          </span>
        )}
        <div className="min-w-0">
          {(kicker || badges) && (
            <div className="mb-1 flex flex-wrap items-center gap-2">
              {kicker && (
                <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-brand-deep">
                  {kicker}
                </span>
              )}
              {badges}
            </div>
          )}
          <h1 className="m-0 font-display text-[28px] font-normal leading-[1.15] tracking-[-0.015em] text-ink sm:text-[34px]">
            {title}
          </h1>
          {description && (
            <p className="m-0 mt-1.5 max-w-2xl text-sm leading-6 text-ink-muted">
              {description}
            </p>
          )}
        </div>
      </div>

      {actions && (
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {actions}
        </div>
      )}
    </header>
  );
}

export function StatCard({
  label,
  value,
  subtext,
  icon,
  tone = "default",
  href,
  ariaLabel,
  footer,
  className,
}: {
  label: string;
  value: React.ReactNode;
  subtext?: React.ReactNode;
  icon?: React.ReactNode;
  tone?: "default" | "brand" | "hero" | "warning" | "danger";
  href?: string;
  ariaLabel?: string;
  footer?: React.ReactNode;
  className?: string;
}) {
  const isHero = tone === "hero";

  const iconToneClasses = {
    default: "border-line bg-subtle text-brand",
    brand: "border-brand-soft-border bg-brand-soft text-brand",
    hero: "border-white/20 bg-white/12 text-[#8df0c4]",
    warning: "border-warning-border bg-warning-soft text-warning",
    danger: "border-danger-border bg-danger-soft text-danger",
  }[tone];

  const surfaceToneClasses = {
    default: "border-line bg-card",
    brand: "border-brand-soft-border bg-card",
    hero: "border-[#0e6047] bg-[linear-gradient(135deg,#073d2f_0%,#0d5842_55%,#177d5a_100%)] text-white shadow-[0_12px_30px_rgba(7,61,47,0.22)]",
    warning: "border-warning-border bg-card",
    danger: "border-danger-border bg-card",
  }[tone];

  const inner = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p
            className={cn(
              "m-0 font-mono text-[10px] font-bold uppercase tracking-[0.12em]",
              isHero ? "text-[#a8e2c9]" : "text-ink-muted",
            )}
          >
            {label}
          </p>
          <div
            className={cn(
              "mt-2 truncate font-mono text-xl font-bold tracking-[-0.02em] tabular-nums sm:text-2xl",
              isHero ? "text-white" : "text-ink",
            )}
          >
            {value}
          </div>
          {subtext && (
            <p
              className={cn(
                "m-0 mt-1 truncate text-xs",
                isHero ? "text-[#ccebe0]" : "text-ink-muted",
              )}
            >
              {subtext}
            </p>
          )}
        </div>
        {icon && (
          <span
            aria-hidden="true"
            className={cn(
              "grid size-10 shrink-0 place-items-center rounded-xl border",
              iconToneClasses,
            )}
          >
            {icon}
          </span>
        )}
      </div>
      {footer && (
        <div
          className={cn(
            "mt-4 flex items-center gap-2 border-t pt-3",
            isHero ? "border-white/15" : "border-line-subtle",
          )}
        >
          {footer}
        </div>
      )}
    </>
  );

  const sharedClasses = cn(
    "relative block overflow-hidden rounded-2xl border p-5 shadow-[var(--shadow-card)] transition-all duration-200",
    surfaceToneClasses,
    href &&
      "group cursor-pointer hover:border-brand/60 hover:shadow-[var(--shadow-card-hover)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-accent/15",
    className,
  );

  if (href) {
    return (
      <Link href={href} aria-label={ariaLabel} className={sharedClasses}>
        {inner}
      </Link>
    );
  }

  return <div className={sharedClasses}>{inner}</div>;
}

export function SectionCard({
  id,
  icon,
  title,
  description,
  action,
  className,
  contentClassName,
  headerClassName,
  children,
}: {
  id?: string;
  icon?: React.ReactNode;
  title?: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  contentClassName?: string;
  headerClassName?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      className={cn(
        "overflow-hidden rounded-2xl border border-line bg-card shadow-[var(--shadow-card)]",
        className,
      )}
    >
      {(title || description || action) && (
        <div
          className={cn(
            "flex flex-col gap-3 border-b border-line-subtle px-5 py-4 sm:flex-row sm:items-center sm:justify-between",
            headerClassName,
          )}
        >
          <div className="flex min-w-0 items-start gap-3">
            {icon && (
              <span
                aria-hidden="true"
                className="grid size-9 shrink-0 place-items-center rounded-xl border border-brand-soft-border bg-brand-soft text-brand"
              >
                {icon}
              </span>
            )}
            <div className="min-w-0">
              {title && (
                <h2 className="m-0 text-sm font-extrabold text-ink sm:text-[15px]">
                  {title}
                </h2>
              )}
              {description && (
                <p className="m-0 mt-0.5 text-xs leading-5 text-ink-muted">
                  {description}
                </p>
              )}
            </div>
          </div>
          {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
        </div>
      )}
      <div className={cn("p-5", contentClassName)}>{children}</div>
    </section>
  );
}

export function FilterPanel({
  title,
  description,
  action,
  className,
  children,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className={cn(
        "overflow-hidden rounded-2xl border border-line bg-card shadow-[var(--shadow-card)]",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-subtle bg-subtle/60 px-5 py-3">
        <div className="min-w-0">
          <h2 className="m-0 text-xs font-extrabold uppercase tracking-[0.08em] text-ink-secondary">
            {title}
          </h2>
          {description && (
            <p className="m-0 mt-0.5 text-xs text-ink-muted">{description}</p>
          )}
        </div>
        {action}
      </div>
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border border-dashed border-line-strong bg-subtle/40 px-6 py-10 text-center",
        className,
      )}
    >
      {icon && (
        <span
          aria-hidden="true"
          className="mb-3 grid size-11 place-items-center rounded-xl border border-brand-soft-border bg-brand-soft text-brand"
        >
          {icon}
        </span>
      )}
      <p className="m-0 text-sm font-bold text-ink">{title}</p>
      {description && (
        <p className="m-0 mt-1 max-w-sm text-xs leading-5 text-ink-muted">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
