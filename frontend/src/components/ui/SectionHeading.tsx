// Section heading: the chalk voice — mono, uppercase, tracked — with an
// optional inline action on the right.

interface SectionHeadingProps {
  children: React.ReactNode;
  action?: React.ReactNode;
}

export function SectionHeading({ children, action }: SectionHeadingProps) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-ink/55">
        {children}
      </h2>
      {action}
    </div>
  );
}
