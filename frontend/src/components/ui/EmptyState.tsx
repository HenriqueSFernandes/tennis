// Empty state component — Campo: hairline dashed field, muted icon,
// plain language.

import type React from "react";

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: EmptyStateProps) {
  return (
    <div className="rounded-md border border-dashed border-ink/15 bg-cream/60 px-6 py-10 text-center">
      <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full border border-ink/10 text-ink/40">
        {icon}
      </div>
      <h3 className="font-semibold text-[15px]">{title}</h3>
      <p className="mx-auto mt-1 max-w-sm text-[13px] leading-relaxed text-ink/60">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
